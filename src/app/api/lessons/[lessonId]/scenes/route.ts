import { lessonParts } from "@/features/learn/live/scenes";
import { scenesSchema } from "@/features/learn/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { askAi } from "@/server/ai/client";
import { countToday } from "@/server/daily-limit";
import { IngestionError } from "@/server/ingestion/types";
import { makeScenes } from "@/server/lessons/scenes";
import { requireLesson } from "@/server/lessons/student-actions";

export const maxDuration = 90;

const TIMEOUT_MS = 80_000;
/** One film has up to 6 parts. */
const PARTS_PER_DAY = 120;

/** Makes the scenes of one part of a lesson, while the teacher already explains the one before. */
export const POST = privateRoute<typeof scenesSchema, { lessonId: string }>(
  scenesSchema,
  async ({ params, input, supabase, userId }) => {
    const { title, stored } = await requireLesson(supabase, params.lessonId);
    if (!stored?.content) throw new ApiError(409, "changed", "השיעור עוד לא נכתב.");
    if (lessonParts(stored.content).length !== input.of || input.part >= input.of) {
      throw new ApiError(409, "changed", "השיעור השתנה. צריך לרענן את העמוד.");
    }
    countToday("scenes", userId, PARTS_PER_DAY);
    try {
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      return { scenes: await makeScenes(title, stored.content, input.part, askAi, signal) };
    } catch (error) {
      console.error("No scenes:", error, error instanceof Error ? (error.cause ?? "") : "");
      const message =
        error instanceof IngestionError ? error.message : "ההדגמה מתעכבת. אפשר לנסות שוב.";
      throw new ApiError(503, "ai_failed", message);
    }
  },
);
