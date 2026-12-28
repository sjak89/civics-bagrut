import { oralExamModes } from "@/features/oral-exam/modes";
import { createExamSchema } from "@/features/oral-exam/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unwrap } from "@/lib/supabase/result";
import { isAiConfigured } from "@/server/ai/client";
import { toRow } from "@/server/oral-exam/advance";
import { BAGRUT_COLUMNS, chooseQuestions, toBagrutQuestion } from "@/server/oral-exam/plan";
import { firstQuestion } from "@/server/oral-exam/steps";
import { listConcepts } from "@/server/questions/source";

/** Keeps one student from using up the shared daily quota of the AI service. */
const EXAMS_PER_DAY = 6;
const RECENT_QUESTIONS = 60;

/** Chooses the questions of a new examination, and opens it. */
export const POST = privateRoute(createExamSchema, async ({ input, supabase, userId }) => {
  if (!isAiConfigured()) {
    throw new ApiError(503, "ai_off", "הבחינה לא זמינה כרגע: שירות ה־AI לא מוגדר בשרת.");
  }
  const db = createAdminClient();
  const { questions, maxMinutes } = oralExamModes[input.mode];
  const [bank, places, recent] = await Promise.all([
    fetchAll((from, to) =>
      db.from("bagrut_questions").select(BAGRUT_COLUMNS).order("id").range(from, to),
    ),
    listConcepts(db, userId, {}),
    supabase
      .from("examination_questions")
      .select("prompt")
      .neq("skill", "intro")
      .order("created_at", { ascending: false })
      .limit(RECENT_QUESTIONS)
      .then(unwrap),
  ]);
  const chosen = chooseQuestions({
    mode: input.mode,
    bank: bank.map(toBagrutQuestion),
    recent: recent.map((row) => row.prompt),
    lessonIds: new Set(places.map((place) => place.lessonId)),
  });
  if (chosen.length < questions) {
    console.error(`Only ${chosen.length} questions of past examinations are stored.`);
    throw new ApiError(503, "no_questions", "הבחינה לא זמינה כרגע: חסרות שאלות במאגר.");
  }
  const allowed = unwrap(
    await db.rpc("count_oral_exam", { p_user_id: userId, p_limit: EXAMS_PER_DAY }),
  );
  if (!allowed) {
    throw new ApiError(429, "daily_limit", "הגעת למספר הבחינות היומי. אפשר להיבחן שוב מחר.");
  }
  const id = unwrap(
    await db.rpc("start_oral_exam", {
      p_user_id: userId,
      p_mode: input.mode,
      p_minutes: maxMinutes,
      p_questions: chosen,
      p_first: toRow(firstQuestion(input.mode, chosen)),
      p_with_help: input.withHelp,
    }),
  );
  return { id };
});
