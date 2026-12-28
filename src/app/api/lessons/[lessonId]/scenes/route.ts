import { lessonParts, type ShownScene } from "@/features/learn/live/scenes";
import { scenesSchema } from "@/features/learn/schemas";
import { afterFirst, ApiError, privateStream } from "@/lib/api/route";
import { streamAi } from "@/server/ai/client";
import { countToday } from "@/server/daily-limit";
import { IngestionError } from "@/server/ingestion/types";
import { streamLessonScenes } from "@/server/lessons/scenes";
import { requireLesson } from "@/server/lessons/student-actions";

export const maxDuration = 90;

const TIMEOUT_MS = 80_000;
/** One film has up to 6 parts. */
const PARTS_PER_DAY = 120;

/** Sends the scenes of one part of a lesson, each as soon as it is written. */
export const POST = privateStream<typeof scenesSchema, ShownScene, { lessonId: string }>(
  scenesSchema,
  async ({ params, input, supabase, userId, signal }) => {
    const { title, stored } = await requireLesson(supabase, params.lessonId);
    if (!stored?.content) throw new ApiError(409, "changed", "השיעור עוד לא נכתב.");
    if (lessonParts(stored.content).length !== input.of || input.part >= input.of) {
      throw new ApiError(409, "changed", "השיעור השתנה. צריך לרענן את העמוד.");
    }
    countToday("scenes", userId, PARTS_PER_DAY);
    try {
      const limit = AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]);
      return await afterFirst(
        streamLessonScenes(title, stored.content, input.part, streamAi, limit),
      );
    } catch (error) {
      console.error("No scenes:", error, error instanceof Error ? (error.cause ?? "") : "");
      const message =
        error instanceof IngestionError ? error.message : "ההדגמה מתעכבת. אפשר לנסות שוב.";
      throw new ApiError(503, "ai_failed", message);
    }
  },
);
