import { filmSchema } from "@/features/learn/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { askAi } from "@/server/ai/client";
import { countToday } from "@/server/daily-limit";
import { IngestionError } from "@/server/ingestion/types";
import { makeFilm } from "@/server/lessons/scenes";
import { topicMaterial } from "@/server/lessons/topic";

export const maxDuration = 90;

const TIMEOUT_MS = 80_000;
const FILMS_PER_DAY = 30;

/** Makes a short animated film about whatever the student wrote. */
export const POST = privateRoute(filmSchema, async ({ input, supabase, userId }) => {
  countToday("films", userId, FILMS_PER_DAY);
  try {
    const { text } = await topicMaterial(supabase, userId, input.topic);
    return await makeFilm(input.topic, text, askAi, AbortSignal.timeout(TIMEOUT_MS));
  } catch (error) {
    console.error("No film:", error, error instanceof Error ? (error.cause ?? "") : "");
    if (!(error instanceof IngestionError)) {
      throw new ApiError(503, "ai_slow", "הסרטון מתעכב. אפשר לנסות שוב.");
    }
    throw new ApiError(
      503,
      "ai_failed",
      error.reason === "quota"
        ? "המכסה החינמית של ה־AI מלאה כרגע. אפשר לנסות שוב מאוחר יותר."
        : error.message,
    );
  }
});
