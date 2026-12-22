import "server-only";

import type { getSession } from "@/lib/auth/session";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { unwrap } from "@/lib/supabase/result";
import { streamAi } from "@/server/ai/client";
import { countLetters } from "@/server/ingestion/text";
import { IngestionError } from "@/server/ingestion/types";
import type { TutorAction, TutorConversation, TutorEvent, TutorPart } from "@/types/domain";

import { AnswerReader } from "./answer";
import { buildPrompt, openQuestion, TUTOR_RULES, type PastMessage } from "./prompt";
import { findMaterial, numberedItems, searchWords, type Carried } from "./search";
import { loadPlaces, toStoredSource, type StoredSource } from "./sources";

type StudentClient = NonNullable<Awaited<ReturnType<typeof getSession>>>["supabase"];

export interface StoredMessage extends PastMessage {
  sources: StoredSource[];
}

const NOT_FOUND = "לא מצאתי תשובה לזה בחומרים שהעלית, ולכן מה שכתבתי הוא הסבר שלי.";

/**
 * Answers the last message of a conversation: finds material, streams the checked answer and
 * saves it. When `signal` aborts, what was already written is saved as a stopped answer.
 */
export async function* answerMessage({
  supabase,
  db,
  userId,
  conversation,
  history,
  message,
  action,
  signal,
  stream = streamAi,
}: {
  supabase: StudentClient;
  db: AdminClient;
  userId: string;
  conversation: TutorConversation;
  /** Everything before `message`. */
  history: StoredMessage[];
  message: string;
  action: TutorAction | null;
  signal: AbortSignal;
  stream?: typeof streamAi;
}): AsyncGenerator<TutorEvent> {
  let search = whatToSearch(history, message, action);
  let material = await findMaterial(supabase, search.question, search.carried, signal);
  if (history.length > 0 && !search.isFollowUp && numberedItems(material).length === 0) {
    // Nothing on its own: it is probably about what came before. Without this the tutor would
    // say that the documents do not cover a topic it has just explained from them.
    search = whatToSearch(history, message, action, true);
    material = await findMaterial(supabase, search.question, search.carried, signal);
  }
  const items = numberedItems(material);
  yield { type: "found", count: material.concepts.length + material.passages.length };

  // Loaded before the answer starts, so that a source can be opened as soon as it appears.
  const placesOf = await loadPlaces(
    supabase,
    items.map((item, index) => toStoredSource(index + 1, item, "")),
  );

  const past = [...history.map((item) => item.text), message].join("\n");
  const isExercise =
    asksForExercise(message, action) || (!action && openQuestion(history) !== null);
  const reader = new AnswerReader(items, past, isExercise);
  const isFirst = history.length === 0;
  const text = buildPrompt({ material, history, message, action, isFirst, isExercise });

  let stopped = false;
  try {
    for await (const words of stream({ task: "tutor", instructions: TUTOR_RULES, text, signal })) {
      yield* reader.read(words).map(toEvent);
    }
  } catch (error) {
    if (!signal.aborted) throw error;
    stopped = true;
  }
  for (const event of reader.end({ stopped }).map(toEvent)) yield event;

  const { parts } = reader;
  if (parts.length === 0) {
    if (stopped) return;
    throw new IngestionError("לא התקבלה תשובה שעומדת בבדיקות. אפשר לנסות שוב.", "auto");
  }
  // A new question that was answered without the documents always says so.
  const kinds = new Set(parts.map((part) => part.kind));
  if (!stopped && !action && !search.isFollowUp && kinds.has("extra")) {
    if (reader.cited.length === 0 && !kinds.has("missing") && !kinds.has("hint")) {
      parts.unshift({ kind: "missing", text: NOT_FOUND });
    }
  }

  const sources = reader.cited.map(({ number, item }) =>
    toStoredSource(number, item, sentencesCiting(parts, number)),
  );
  const title = isFirst && !isExercise ? reader.title?.slice(0, 80).trim() : null;
  const saved = unwrap(
    await db
      .from("tutor_messages")
      .insert({
        conversation_id: conversation.id,
        user_id: userId,
        role: "tutor",
        text: parts.map((part) => part.text).join("\n\n"),
        parts: parts as unknown as NonNullable<Json>,
        sources: sources as unknown as NonNullable<Json>,
        stopped,
      })
      .select("id, text")
      .single(),
  );
  const updated = unwrap(
    await db
      .from("tutor_conversations")
      .update({ updated_at: new Date().toISOString(), ...(title && { title }) })
      .eq("id", conversation.id)
      .eq("user_id", userId)
      .select("id, title, updated_at")
      .single(),
  );
  yield {
    type: "done",
    conversation: { id: updated.id, title: updated.title, updatedAt: updated.updated_at },
    message: {
      ...saved,
      role: "tutor",
      parts,
      sources: sources.map(placesOf),
      stopped,
    },
  };

  function toEvent(event: ReturnType<AnswerReader["read"]>[number]): TutorEvent {
    if (event.type !== "source") return event;
    return {
      type: "source",
      source: placesOf(toStoredSource(event.number, event.item, event.item.text)),
    };
  }
}

function sentencesCiting(parts: TutorPart[], number: number) {
  return parts
    .flatMap((part) => part.text.split("\n"))
    .filter((line) => line.includes(`[${number}]`))
    .join(" ");
}

const EXERCISE_WORDS =
  /(?<!\p{L})(?:ת?בחן|ת?בחני|ת?בחנו|ת?תרגל|ת?תרגלי|ת?תרגלו|לתרגל|תרגול|להיבחן|מבחן|שאל אותי|שאלי אותי|שאלו אותי|תשאל אותי|תשאלי אותי|שאלת תרגול|שאלה לתרגול|שאלות לתרגול|תן לי שאלה|תני לי שאלה)(?!\p{L})/u;

/** Whether the student wants to be tested, with the button or in their own words. */
export function asksForExercise(message: string, action: TutorAction | null) {
  return action === "quiz" || (!action && EXERCISE_WORDS.test(message));
}

/** With fewer words of its own, a message such as "ולמה?" is about what came before it. */
const OWN_WORDS = 2;
/** Words that point back at something: "השווה ביניהם", "מי בחר אותו". */
const POINTS_BACK =
  /(?<!\p{L})(?:ו?ביניהם|ו?ביניהן|שניהם|שתיהן|ה?שניים|ש?ל?הם|ש?ל?הן|של[והך]|אות[והםן]|עלי[והך]|עליהם|עליהן|לגביו|לגביהם|הזה|הזאת|הזו|האלה|האלו|הנ["״]ל|הקודם|הקודמת|שאמרת|שכתבת)(?!\p{L})/u;

/**
 * What to look for in the material. "תן לי דוגמה" says nothing about the topic, so a follow-up
 * message is searched together with the messages before it, and keeps their sources.
 */
export function whatToSearch(
  history: StoredMessage[],
  message: string,
  action: TutorAction | null,
  isAboutBefore = POINTS_BACK.test(message),
): { question: string | null; carried: Carried; isFollowUp: boolean } {
  const nothing: Carried = { factIds: [], pages: [] };
  const last = history.findLast((item) => item.role === "tutor");
  if (!last) {
    const hasTopic = searchWords(message).length > 0;
    return { question: hasTopic ? message : null, carried: nothing, isFollowUp: false };
  }
  const open = action ? null : openQuestion(history);
  const isFollowUp =
    isAboutBefore || action !== null || open !== null || searchWords(message).length < OWN_WORDS;

  const carried: Carried = isFollowUp
    ? {
        factIds: last.sources.flatMap((source) => ("factIds" in source ? source.factIds : [])),
        pages: last.sources.flatMap((source) =>
          "factIds" in source ? [] : { documentId: source.documentId, page: source.page },
        ),
      }
    : nothing;
  if (!isFollowUp) return { question: message, carried, isFollowUp };

  const topic = history.findLast(
    (item) => item.role === "student" && searchWords(item.text).length > 0,
  );
  const around = open ? open.question : topic?.text;
  const question = [around, action ? null : message]
    .filter(Boolean)
    .join("\n")
    .replace(/ ?\[\d+\]/g, "");
  if (countLetters(question) > 0) return { question, carried, isFollowUp };
  // A quiz that began without a topic: its own words say what it is about.
  return { question: last.text.replace(/ ?\[\d+\]/g, "").slice(0, 600), carried, isFollowUp };
}
