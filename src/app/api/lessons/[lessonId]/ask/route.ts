import { askSchema } from "@/features/learn/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { askAi } from "@/server/ai/client";
import { IngestionError } from "@/server/ingestion/types";
import { answerQuestion } from "@/server/lessons/ask";
import { blocksOf } from "@/server/lessons/content";
import { loadLessonSource } from "@/server/lessons/source";
import { requireLesson } from "@/server/lessons/student-actions";
import { loadSources } from "@/services/supabase/lessons";
import type { LessonAnswer } from "@/types/domain";

export const maxDuration = 60;

const ANSWER_TIMEOUT_MS = 50_000;
/** Keeps one student from using up the shared daily quota of the AI service. */
const QUESTIONS_PER_DAY = 40;
const DAY_MS = 86_400_000;

const labels = { simpler: "הסבר פשוט יותר", example: "דוגמה נוספת" };

/** Answers a question about one paragraph, and keeps the answer with the lesson. */
export const POST = privateRoute<typeof askSchema, { lessonId: string }>(
  askSchema,
  async ({ input, params, supabase, userId }): Promise<LessonAnswer> => {
    const { stored } = await requireLesson(supabase, params.lessonId);
    const block =
      stored?.content && blocksOf(stored.content).find((item) => item.id === input.blockId);
    if (!block) {
      throw new ApiError(409, "changed", "הפסקה הזאת השתנתה. צריך לרענן את העמוד.");
    }
    const { count, error } = await supabase
      .from("lesson_questions")
      .select("id", { count: "exact", head: true })
      .gte("created_at", new Date(Date.now() - DAY_MS).toISOString());
    if (error) throw error;
    if ((count ?? 0) >= QUESTIONS_PER_DAY) {
      throw new ApiError(429, "daily_limit", "הגעת למספר השאלות היומי. אפשר להמשיך לשאול מחר.");
    }

    const db = createAdminClient();
    const loaded = await loadLessonSource(db, userId, params.lessonId);
    if (!loaded) {
      throw new ApiError(409, "no_material", "החומר של השיעור הזה נמחק, ולכן אי אפשר לשאול עליו.");
    }
    const question = input.kind === "question" ? input.question : labels[input.kind];
    const answer = await answerQuestion(
      {
        source: loaded.source,
        paragraph: block.text,
        paragraphFactIds: block.factIds,
        kind: input.kind,
        question,
        quote: input.quote,
      },
      askAi,
      AbortSignal.timeout(ANSWER_TIMEOUT_MS),
    ).catch((failure) => {
      if (failure instanceof IngestionError) {
        console.error("A lesson question failed:", failure.message, failure.cause ?? "");
        throw new ApiError(
          503,
          "ai_failed",
          failure.reason === "quota"
            ? "המכסה החינמית של ה־AI מלאה כרגע. אפשר לנסות שוב מאוחר יותר."
            : failure.message,
        );
      }
      if (failure instanceof DOMException && failure.name === "TimeoutError") {
        throw new ApiError(503, "ai_slow", "התשובה מתעכבת. אפשר לנסות שוב.");
      }
      throw failure;
    });

    const { id } = unwrap(
      await db
        .from("lesson_questions")
        .insert({
          user_id: userId,
          lesson_id: params.lessonId,
          block_id: block.id,
          kind: input.kind,
          question,
          answer: answer.answer,
          fact_ids: answer.factIds,
        })
        .select("id")
        .single(),
    );
    const sources = await loadSources(answer.factIds);
    return {
      id,
      blockId: block.id,
      kind: input.kind,
      question,
      answer: answer.answer,
      sources: Object.values(sources),
    };
  },
);
