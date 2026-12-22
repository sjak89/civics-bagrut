import { connectSchema } from "@/features/oral-exam/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { createLiveConnection, LIVE_MODELS } from "@/server/ai/client";
import { liveSetup } from "@/server/oral-exam/examiner";
import { requireOpenExam } from "@/server/oral-exam/state";
import { IngestionError } from "@/server/ingestion/types";
import { recentTurns } from "@/server/oral-exam/state";

/** A full examination needs about five. The rest is for breaks in the connection. */
const MAX_CONNECTIONS = 24;

/** Prepares one live connection to the examiner. The browser opens it by itself. */
export const POST = privateRoute<typeof connectSchema, { examId: string }>(
  connectSchema,
  async ({ input, params, supabase }) => {
    const db = createAdminClient();
    const exam = await requireOpenExam(supabase, db, params.examId);
    const recent = await recentTurns(supabase, params.examId);
    const allowed = unwrap(
      await db.rpc("count_voice_connection", {
        p_examination_id: params.examId,
        p_limit: MAX_CONNECTIONS,
      }),
    );
    if (!allowed) {
      throw new ApiError(429, "connections", "החיבור הקולי נקטע יותר מדי פעמים.");
    }
    const model = LIVE_MODELS[input.attempt % LIVE_MODELS.length];
    try {
      const { url } = await createLiveConnection(liveSetup(model, exam, recent));
      return { url, model: `models/${model}`, isNew: recent.length === 0, state: exam.state };
    } catch (error) {
      console.error("No live connection:", error, error instanceof Error ? error.cause : "");
      const isQuota = !(error instanceof IngestionError) || error.reason === "quota";
      throw new ApiError(
        503,
        "voice_off",
        isQuota ? "המכסה החינמית של השיחה הקולית מלאה כרגע." : "השיחה הקולית לא זמינה כרגע.",
      );
    }
  },
);
