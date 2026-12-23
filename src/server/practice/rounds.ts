import "server-only";

import { randomUUID } from "node:crypto";

import { ApiError } from "@/lib/api/route";
import type { AdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unwrap } from "@/lib/supabase/result";
import { toApiError } from "@/server/ai/api-error";
import { isAiConfigured, type AskAi } from "@/server/ai/client";
import { generateQuestions, shuffle } from "@/server/questions/generate";
import { listConcepts, loadQuestionSource, type ConceptPlace } from "@/server/questions/source";
import type { QuestionSpec, QuestionType } from "@/server/questions/types";
import type { Difficulty, PracticeFocus, PracticeMode } from "@/types/domain";

import { planRound, type Slot } from "./plan";
import { toQuestionInsert } from "./questions";

export interface RoundRequest {
  mode: PracticeMode;
  focus: PracticeFocus;
  chapterId?: string;
  lessonId?: string;
  /** The name of one concept, for practising a recurring mistake. */
  topic?: string;
  difficulty: Difficulty | null;
  count: number;
}

/** Topics whose last answers average below this are weak. */
export const WEAK_BELOW = 70;
/** One request writes this many questions at most. */
const PER_REQUEST = 8;
/** Other concepts in the request, for wrong options and for matching. */
const NEIGHBOURS = 8;
/** Some pairs may be left out by the checks, and a question needs three. */
const PAIRS = 5;
const REQUESTS_PER_DAY = 40;
const TIMEOUT_MS = 100_000;

interface Item {
  question_id: string | null;
  flashcard_id: string | null;
}

/**
 * Puts a round together and saves it. Questions that the student has not answered yet come
 * first, the AI writes the ones that are missing, and answered questions fill what is left.
 * Returns the id of the round.
 */
export async function createRound(
  db: AdminClient,
  userId: string,
  request: RoundRequest,
  ask: AskAi,
): Promise<string> {
  unwrap(await db.rpc("refresh_practice_material", { p_user_id: userId }));
  const bank = await loadBank(db, userId, request);
  const { items, note } =
    request.focus === "mistakes"
      ? pickMistakes(bank, request)
      : await fillRound(db, userId, request, bank, ask);

  const id = randomUUID();
  unwrap(
    await db.from("practice_sessions").insert({
      id,
      user_id: userId,
      mode: request.mode,
      focus: request.focus,
      total_items: items.length,
      note,
    }),
  );
  const { error } = await db
    .from("practice_session_items")
    .insert(
      items.map((item, position) => ({ ...item, session_id: id, user_id: userId, position })),
    );
  if (error) {
    await db.from("practice_sessions").delete().eq("id", id).eq("user_id", userId);
    throw error;
  }
  return id;
}

/* ---------- What the student already has ---------- */

type Bank = Awaited<ReturnType<typeof loadBank>>;

/** Every question and card that fits the choice of chapter and topic, with the results so far. */
async function loadBank(db: AdminClient, userId: string, request: RoundRequest) {
  const mine = `owner_id.is.null,owner_id.eq.${userId}`;
  const [questions, results, topics, cards, reviews] = await Promise.all([
    fetchAll((from, to) =>
      db
        .from("practice_questions")
        .select(
          "id, owner_id, question_type, difficulty, chapter_id, lesson_id, topic, prompt, knowledge_concept_id",
        )
        .or(mine)
        .eq("is_published", true)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      db
        .from("question_results")
        .select("question_id, last_correct, wrong_answers, last_answered_at")
        .eq("user_id", userId)
        .order("question_id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      db
        .from("topic_results")
        .select("chapter_id, lesson_id, topic, recent_score")
        .eq("user_id", userId)
        .lt("recent_score", WEAK_BELOW)
        .order("recent_score")
        .order("topic")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      db
        .from("flashcards")
        .select("id, owner_id, chapter_id, lesson_id, topic")
        .or(mine)
        .eq("is_published", true)
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      db
        .from("flashcard_reviews")
        .select("flashcard_id, due_at, last_rating")
        .eq("user_id", userId)
        .order("flashcard_id")
        .range(from, to),
    ),
  ]);

  const weak = new Set(topics.map(topicKey));
  const fits = (row: { chapter_id: string; lesson_id: string | null; topic: string }) =>
    (!request.chapterId || row.chapter_id === request.chapterId) &&
    (!request.lessonId || row.lesson_id === request.lessonId) &&
    (!request.topic || row.topic === request.topic) &&
    (request.focus !== "weak" || weak.has(topicKey(row)));
  const result = new Map(results.map((row) => [row.question_id, row]));
  const review = new Map(reviews.map((row) => [row.flashcard_id, row]));
  return {
    all: questions,
    questions: questions
      .filter(fits)
      .map((row) => ({ ...row, result: result.get(row.id) ?? null })),
    cards: cards.filter(fits).map((row) => ({ ...row, review: review.get(row.id) ?? null })),
    weakTopics: topics,
  };
}

const topicKey = (row: {
  chapter_id: string | null;
  lesson_id: string | null;
  topic: string | null;
}) => JSON.stringify([row.chapter_id, row.lesson_id, row.topic]);

const asQuestion = (row: { id: string }): Item => ({ question_id: row.id, flashcard_id: null });
const asCard = (row: { id: string }): Item => ({ question_id: null, flashcard_id: row.id });

/* ---------- Repeating mistakes ---------- */

/** Questions whose last answer was wrong. The most repeated mistakes come first. */
function pickMistakes(bank: Bank, { mode, count, difficulty }: RoundRequest) {
  const wrong = bank.questions
    .filter((row) => row.result?.last_correct === false)
    .filter((row) => mode === "mixed" || row.question_type === mode)
    .filter((row) => difficulty === null || row.difficulty === difficulty)
    .sort(
      (a, b) =>
        b.result!.wrong_answers! - a.result!.wrong_answers! ||
        a.result!.last_answered_at!.localeCompare(b.result!.last_answered_at!),
    )
    .map(asQuestion);
  const cards =
    mode === "mixed" || mode === "flashcards"
      ? bank.cards.filter((card) => card.review?.last_rating === "unknown").map(asCard)
      : [];
  const items = [...wrong, ...cards].slice(0, count);
  if (items.length === 0) {
    throw new ApiError(409, "no_mistakes", "אין כרגע טעויות לתקן בבחירה הזאת. כל הכבוד!");
  }
  return { items, note: null };
}

/* ---------- New rounds ---------- */

async function fillRound(
  db: AdminClient,
  userId: string,
  request: RoundRequest,
  bank: Bank,
  ask: AskAi,
) {
  if (request.focus === "weak" && bank.weakTopics.length === 0) {
    throw new ApiError(
      409,
      "no_weak_topics",
      "עוד לא נמצאו נושאים חלשים. הם יופיעו כאן אחרי תשובות עם ציון נמוך.",
    );
  }
  const slots = planRound(request.mode, request.count, request.difficulty);
  const filled = new Array<Item | null>(slots.length).fill(null);
  const used = new Set<string>();
  const fill = (
    candidates: { id: string }[],
    matches: (slot: Slot) => boolean,
    as: typeof asCard,
  ) => {
    for (const [index, slot] of slots.entries()) {
      if (filled[index] || !matches(slot)) continue;
      const next = candidates.find((row) => !used.has(row.id));
      if (!next) return;
      used.add(next.id);
      filled[index] = as(next);
    }
  };
  const fillQuestions = (isNew: boolean, sameDifficulty: boolean, onlyOwn = false) => {
    const rows = shuffle(
      bank.questions.filter(
        (row) => (row.result === null) === isNew && (!onlyOwn || row.owner_id !== null),
      ),
    );
    // What was answered longest ago comes back first.
    if (!isNew) {
      rows.sort((a, b) => a.result!.last_answered_at!.localeCompare(b.result!.last_answered_at!));
    }
    // The student's own material goes before the shared questions.
    rows.sort((a, b) => Number(a.owner_id === null) - Number(b.owner_id === null));
    for (const { type, difficulty } of slots) {
      const fitting = rows.filter(
        (row) => row.question_type === type && (!sameDifficulty || row.difficulty === difficulty),
      );
      fill(
        fitting,
        (slot) => slot.type === type && (!sameDifficulty || slot.difficulty === difficulty),
        asQuestion,
      );
    }
  };

  fill(cardsByUrgency(bank.cards), (slot) => slot.type === "flashcard", asCard);
  fillQuestions(true, true, true);

  let note: string | null = null;
  let failure: ApiError | null = null;
  const missing = slots.flatMap((slot, index) =>
    filled[index] || slot.type === "flashcard" ? [] : [index],
  );
  if (missing.length > 0) {
    try {
      const written = await writeQuestions(
        db,
        userId,
        request,
        bank,
        missing.map((index) => slots[index]),
        ask,
      );
      for (const { place, id } of written) filled[missing[place]] = asQuestion({ id });
    } catch (error) {
      failure = error instanceof ApiError ? error : toApiError(error, "Writing questions");
    }
  }
  // Rather an answered question than an empty place, and rather another difficulty than none.
  // The shared sample questions are only for what the student's own material cannot fill.
  fillQuestions(true, false, true);
  fillQuestions(true, true);
  fillQuestions(true, false);
  fillQuestions(false, true);
  fillQuestions(false, false);

  const items = filled.filter((item) => item !== null);
  if (items.length === 0) {
    throw (
      failure ??
      new ApiError(
        409,
        "no_material",
        request.mode === "flashcards"
          ? "אין כרטיסיות בבחירה הזאת. כרטיסיות נוצרות מההגדרות שבחומרי הלימוד שלך."
          : "אין בחומרים שלך מספיק מידע לבחירה הזאת. אפשר לבחור נושא אחר או להעלות עוד חומר.",
      )
    );
  }
  if (failure) note = `לא נכתבו שאלות חדשות: ${failure.message}`;
  else if (items.length < slots.length) {
    note = `נמצאו ${items.length} מתוך ${slots.length} פריטים שמתאימים לבחירה שלך.`;
  }
  return { items, note };
}

/** Cards that are due, then new ones, then the ones that come back soonest. */
export function cardsByUrgency<
  Card extends { owner_id: string | null; review: { due_at: string } | null },
>(cards: Card[], now = new Date()) {
  const rank = (card: Card) => (!card.review ? 1 : new Date(card.review.due_at) <= now ? 0 : 2);
  return shuffle(cards).sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.review && b.review
        ? Date.parse(a.review.due_at) - Date.parse(b.review.due_at)
        : Number(a.owner_id === null) - Number(b.owner_id === null)),
  );
}

/**
 * Lets the AI write questions for the given places, and adds them to the student's questions.
 * Concepts with the fewest questions so far go first, so that all of the material is covered.
 */
async function writeQuestions(
  db: AdminClient,
  userId: string,
  request: RoundRequest,
  bank: Bank,
  slots: Slot[],
  ask: AskAi,
) {
  const concepts = await listConcepts(db, userId, {
    chapterIds: request.chapterId ? [request.chapterId] : undefined,
    lessonIds: request.lessonId ? [request.lessonId] : undefined,
  });
  const inFocus = concepts.filter(focusFilter(request, bank));
  if (inFocus.length === 0) return [];
  if (!isAiConfigured()) {
    throw new ApiError(503, "ai_off", "שירות ה־AI לא מוגדר בשרת.");
  }
  const groups = Array.from({ length: Math.ceil(slots.length / PER_REQUEST) }, (_, index) =>
    slots.slice(index * PER_REQUEST, (index + 1) * PER_REQUEST),
  );
  for (let used = 0; used < groups.length; used++) {
    const allowed = unwrap(
      await db.rpc("count_ai_use", {
        p_user_id: userId,
        p_kind: "questions",
        p_limit: REQUESTS_PER_DAY,
      }),
    );
    if (!allowed) {
      throw new ApiError(429, "daily_limit", "הגעת למספר השאלות החדשות היומי. אפשר להמשיך מחר.");
    }
  }

  const counts = new Map<string, number>();
  for (const { knowledge_concept_id: id } of bank.all) {
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const queue = shuffle(inFocus).sort((a, b) => (counts.get(a.id) ?? 0) - (counts.get(b.id) ?? 0));
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const answers = await Promise.allSettled(
    groups.map(async (group, number) => {
      const chosen = group.map((_, index) => queue[(number * PER_REQUEST + index) % queue.length]);
      const near = shuffle(concepts)
        .filter((concept) => !chosen.includes(concept))
        .sort(
          (a, b) =>
            Number(chosen.some((concept) => concept.lessonId === b.lessonId)) -
            Number(chosen.some((concept) => concept.lessonId === a.lessonId)),
        )
        .slice(0, NEIGHBOURS);
      // Told apart by name, because orders without a topic get the same few concepts each time.
      const paired = group.map(({ type }, index) =>
        type === "matching" ? pairedConcepts(chosen[index], inFocus, concepts) : [],
      );
      const ids = [...new Set([...chosen, ...paired.flat(), ...near].map((concept) => concept.id))];
      const source = await loadQuestionSource(db, userId, { conceptIds: ids });
      const names = new Set(chosen.map((concept) => concept.name));
      const specs = group.map(({ type, difficulty }, index): QuestionSpec => ({
        type: type as QuestionType,
        difficulty: difficulty ?? 2,
        ...(type === "matching"
          ? { brief: `one pair for each of: ${paired[index].map(({ name }) => name).join("; ")}` }
          : { conceptId: chosen[index].id }),
      }));
      const avoid = bank.all
        .filter((row) => row.owner_id !== null && names.has(row.topic))
        .map((row) => row.prompt);
      const questions = await generateQuestions({ source, specs, avoid }, ask, { signal });
      return questions.map((question) => ({
        place: number * PER_REQUEST + question.spec,
        id: `q-${randomUUID()}`,
        question,
      }));
    }),
  );
  const written = answers.flatMap((answer) => (answer.status === "fulfilled" ? answer.value : []));
  const failed = answers.find((answer) => answer.status === "rejected");
  if (written.length === 0 && failed) throw failed.reason;
  if (failed) console.error("Some questions were not written:", failed.reason);
  if (written.length > 0) {
    unwrap(
      await db
        .from("practice_questions")
        .insert(written.map(({ id, question }) => toQuestionInsert(id, userId, question))),
    );
  }
  return written;
}

/** The concepts of one matching question: `first`, and others that are taught near it. */
function pairedConcepts(first: ConceptPlace, inFocus: ConceptPlace[], all: ConceptPlace[]) {
  const pool = inFocus.length >= PAIRS ? inFocus : all;
  const distance = (concept: ConceptPlace) =>
    concept.lessonId === first.lessonId ? 0 : concept.chapterId === first.chapterId ? 1 : 2;
  const others = shuffle(pool.filter((concept) => concept !== first))
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, PAIRS - 1);
  return [first, ...others];
}

function focusFilter(request: RoundRequest, bank: Bank) {
  if (request.topic) {
    return (concept: ConceptPlace) =>
      concept.name === request.topic || concept.lessonTitle === request.topic;
  }
  if (request.focus !== "weak") return () => true;
  const names = new Set(bank.weakTopics.map((row) => row.topic));
  // Matching questions, and shared ones, cover a whole lesson or chapter.
  const lessons = new Set(bank.weakTopics.map((row) => row.lesson_id).filter(Boolean));
  const chapters = new Set(
    bank.weakTopics.filter((row) => !row.lesson_id).map((row) => row.chapter_id),
  );
  return (concept: ConceptPlace) =>
    names.has(concept.name) || lessons.has(concept.lessonId) || chapters.has(concept.chapterId);
}
