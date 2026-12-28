import { filmSchema } from "@/features/learn/schemas";
import { afterFirst, ApiError, privateStream } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { streamAi } from "@/server/ai/client";
import { countToday } from "@/server/daily-limit";
import { IngestionError } from "@/server/ingestion/types";
import { streamFilm } from "@/server/lessons/scenes";
import { topicMaterial } from "@/server/lessons/topic";

export const maxDuration = 90;

const TIMEOUT_MS = 80_000;

/** Makes a short animated film about whatever the student wrote, and sends scene after scene. */
export const POST = privateStream(filmSchema, async ({ input, supabase, userId, signal }) => {
  await countToday(createAdminClient(), userId, "films");
  try {
    const { text } = await topicMaterial(supabase, userId, input.topic);
    const limit = AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]);
    return await afterFirst(streamFilm(input.topic, text, streamAi, limit));
  } catch (error) {
    console.error("No film:", error, error instanceof Error ? (error.cause ?? "") : "");
    if (!(error instanceof IngestionError)) {
      throw new ApiError(503, "ai_slow", "הסרטון מתעכב. אפשר לנסות שוב.");
    }
    throw new ApiError(503, "ai_failed", error.message);
  }
});
