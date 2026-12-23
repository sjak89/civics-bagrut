import { scenesSchema } from "@/features/learn/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { askAi } from "@/server/ai/client";
import { countToday } from "@/server/daily-limit";
import { IngestionError } from "@/server/ingestion/types";
import { makeScenes } from "@/server/lessons/scenes";
import { requireLesson } from "@/server/lessons/student-actions";

export const maxDuration = 60;

const TIMEOUT_MS = 55_000;
const FILMS_PER_DAY = 30;

/** Makes the animated explanation of a lesson, while the teacher is already opening it. */
export const POST = privateRoute<typeof scenesSchema, { lessonId: string }>(
  scenesSchema,
  async ({ params, supabase, userId }) => {
    const { title, stored } = await requireLesson(supabase, params.lessonId);
    if (!stored?.content) throw new ApiError(409, "changed", "השיעור עוד לא נכתב.");
    countToday("scenes", userId, FILMS_PER_DAY);
    try {
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      return { scenes: await makeScenes(title, stored.content, askAi, signal) };
    } catch (error) {
      console.error("No scenes:", error, error instanceof Error ? (error.cause ?? "") : "");
      const message =
        error instanceof IngestionError ? error.message : "ההדגמה מתעכבת. אפשר לנסות שוב.";
      throw new ApiError(503, "ai_failed", message);
    }
  },
);
