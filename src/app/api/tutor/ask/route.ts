import { after } from "next/server";

import { askTutorSchema } from "@/features/tutor/schemas";
import { ApiError, privateStream } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { isAiConfigured } from "@/server/ai/client";
import { IngestionError } from "@/server/ingestion/types";
import { prepareSearch } from "@/server/tutor/prepare-search";
import { ACTION_LABELS } from "@/server/tutor/prompt";
import { answerMessage, type StoredMessage } from "@/server/tutor/reply";
import { storedSourcesSchema } from "@/server/tutor/sources";
import type { TutorAction, TutorConversation, TutorEvent, TutorPart } from "@/types/domain";

export const maxDuration = 300;

/** Keeps one student from using up the shared daily quota of the AI service. */
const QUESTIONS_PER_DAY = 60;
/** The student waits for this part of preparing new material. The rest goes on afterwards. */
const PREPARE_MS = 5_000;
const PREPARE_LATER_MS = 180_000;
const TITLE_LENGTH = 50;
/** More than the model gets to see, so that open questions and hints are recognised. */
const HISTORY_ROWS = 24;

/** Saves the student's message, and streams the tutor's answer to it. */
export const POST = privateStream(
  askTutorSchema,
  async ({ input, supabase, userId, signal }): Promise<AsyncIterable<TutorEvent>> => {
    if (!isAiConfigured()) {
      throw new ApiError(503, "ai_off", "המורה לא זמין כרגע: שירות ה־AI לא מוגדר בשרת.");
    }
    const db = createAdminClient();
    // Read with the student's own client, which proves that the conversation is theirs.
    const [found, rows] = input.conversationId
      ? await Promise.all([
          supabase
            .from("tutor_conversations")
            .select("id, title, updated_at")
            .eq("id", input.conversationId)
            .maybeSingle()
            .then(unwrap),
          supabase
            .from("tutor_messages")
            .select("role, text, action, parts, sources")
            .eq("conversation_id", input.conversationId)
            .order("number", { ascending: false })
            .limit(HISTORY_ROWS)
            .then(unwrap),
        ])
      : [null, []];
    if (input.conversationId && !found) {
      throw new ApiError(404, "not_found", "השיחה לא נמצאה. אולי היא נמחקה.");
    }
    const history = rows.reverse().map((row): StoredMessage & { action: string | null } => ({
      role: row.role as StoredMessage["role"],
      text: row.text,
      action: row.action,
      parts: row.parts as unknown as TutorPart[],
      sources: storedSourcesSchema.parse(row.sources),
    }));
    const unanswered = input.retry ? history.pop() : null;
    if (input.retry && unanswered?.role !== "student") {
      throw new ApiError(409, "answered", "להודעה הזאת כבר יש תשובה. צריך לרענן את העמוד.");
    }

    const allowed = unwrap(
      await db.rpc("count_tutor_question", { p_user_id: userId, p_limit: QUESTIONS_PER_DAY }),
    );
    if (!allowed) {
      throw new ApiError(429, "daily_limit", "הגעת למספר השאלות היומי. אפשר להמשיך לשאול מחר.");
    }

    const action = (unanswered ? unanswered.action : input.action) as TutorAction | null;
    const message = unanswered?.text ?? (input.message || ACTION_LABELS[input.action!]);
    const row =
      found ??
      unwrap(
        await db
          .from("tutor_conversations")
          .insert({ user_id: userId, title: firstTitle(message) })
          .select("id, title, updated_at")
          .single(),
      );
    const conversation: TutorConversation = {
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at,
    };
    if (!unanswered) {
      unwrap(
        await db.from("tutor_messages").insert({
          conversation_id: conversation.id,
          user_id: userId,
          role: "student",
          text: message,
          action: action ?? null,
        }),
      );
    }

    // Set up here, because it needs the request, which ends before the stream does.
    let isPrepared = true;
    after(async () => {
      if (!isPrepared) await prepareSearch(db, userId, PREPARE_LATER_MS);
    });

    return (async function* () {
      yield { type: "start", conversation } satisfies TutorEvent;
      try {
        isPrepared = await prepareSearch(db, userId, PREPARE_MS);
        yield* answerMessage({
          supabase,
          db,
          userId,
          conversation,
          history,
          message,
          action: action ?? null,
          signal,
        });
      } catch (error) {
        if (!signal.aborted) yield toErrorEvent(error);
      }
    })();
  },
);

function firstTitle(message: string) {
  const line = message.replace(/\s+/g, " ").trim();
  if (line.length <= TITLE_LENGTH) return line;
  return `${line.slice(0, TITLE_LENGTH).replace(/\s+\S*$/, "")}...`;
}

function toErrorEvent(error: unknown): TutorEvent {
  if (!(error instanceof IngestionError)) {
    console.error("The tutor failed:", error);
    return { type: "error", code: "internal", message: "משהו השתבש אצלנו. אפשר לנסות שוב." };
  }
  console.error("The tutor got no answer:", error.message, error.cause ?? "");
  const message =
    error.reason === "quota"
      ? "המכסה החינמית של ה־AI מלאה כרגע. אפשר לנסות שוב בעוד כמה דקות."
      : error.reason === "busy"
        ? "שירות ה־AI עמוס כרגע. אפשר לנסות שוב בעוד רגע."
        : error.message;
  return { type: "error", code: error.reason ?? "ai_failed", message };
}
