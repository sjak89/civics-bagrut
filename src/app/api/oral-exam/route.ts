import { oralExamModes } from "@/features/oral-exam/modes";
import { createExamSchema } from "@/features/oral-exam/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { askAi, isAiConfigured } from "@/server/ai/client";
import { IngestionError } from "@/server/ingestion/types";
import { INTRO_PROMPT } from "@/server/oral-exam/examiner";
import { prepareQuestions } from "@/server/oral-exam/plan";
import { loadQuestionSource } from "@/server/questions/source";

export const maxDuration = 180;

/** Keeps one student from using up the shared daily quota of the AI service. */
const EXAMS_PER_DAY = 6;
const PREPARE_MS = 150_000;
const RECENT_QUESTIONS = 30;

/** Writes the questions of a new examination, and opens it. */
export const POST = privateRoute(createExamSchema, async ({ input, supabase, userId }) => {
  if (!isAiConfigured()) {
    throw new ApiError(503, "ai_off", "הבחינה לא זמינה כרגע: שירות ה־AI לא מוגדר בשרת.");
  }
  const db = createAdminClient();
  const { prepared, maxMinutes } = oralExamModes[input.mode];
  const [source, recent] = await Promise.all([
    loadQuestionSource(db, userId, {}, prepared),
    supabase
      .from("examination_questions")
      .select("prompt")
      .neq("skill", "intro")
      .order("created_at", { ascending: false })
      .limit(RECENT_QUESTIONS)
      .then(unwrap),
  ]);
  if (source.concepts.length === 0) {
    throw new ApiError(
      409,
      "no_material",
      "אין עדיין חומר לשאול עליו. צריך להעלות חומרי לימוד ולחכות שהניתוח שלהם יסתיים.",
    );
  }
  const allowed = unwrap(
    await db.rpc("count_oral_exam", { p_user_id: userId, p_limit: EXAMS_PER_DAY }),
  );
  if (!allowed) {
    throw new ApiError(429, "daily_limit", "הגעת למספר הבחינות היומי. אפשר להיבחן שוב מחר.");
  }
  try {
    const questions = await prepareQuestions(
      { mode: input.mode, source, avoid: recent.map((row) => row.prompt) },
      askAi,
      AbortSignal.timeout(PREPARE_MS),
    );
    const id = unwrap(
      await db.rpc("start_oral_exam", {
        p_user_id: userId,
        p_mode: input.mode,
        p_minutes: maxMinutes,
        p_questions: questions,
        p_first: { prompt: INTRO_PROMPT },
      }),
    );
    return { id };
  } catch (error) {
    console.error("An examination was not prepared:", error);
    const isQuota = error instanceof IngestionError && error.reason === "quota";
    throw new ApiError(
      503,
      "not_prepared",
      isQuota
        ? "המכסה החינמית של ה־AI מלאה כרגע. אפשר לנסות שוב מאוחר יותר."
        : "לא הצלחנו להכין את השאלות. אפשר לנסות שוב.",
    );
  }
});
