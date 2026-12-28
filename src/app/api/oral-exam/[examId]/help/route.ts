import { helpSchema } from "@/features/oral-exam/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { requireOpenExam } from "@/server/oral-exam/state";

/** Explains the answer to the current question, in an examination with help. */
export const POST = privateRoute<typeof helpSchema, { examId: string }>(
  helpSchema,
  async ({ input, params, supabase }) => {
    const db = createAdminClient();
    const exam = await requireOpenExam(supabase, db, params.examId);
    if (!exam.state.withHelp) {
      throw new ApiError(403, "no_help", "הבחינה הזאת היא בלי עזרת תשובות.");
    }
    if (exam.state.isFinished || exam.state.step !== input.step) {
      throw new ApiError(409, "moved", "הבחינה כבר התקדמה לשאלה אחרת.");
    }
    const number = exam.asked.at(-1)!.number;
    const question = exam.plan.find((item) => item.number === number);
    if (!question) throw new ApiError(404, "no_answer", "לשאלה הזאת אין הסבר.");
    unwrap(
      await db
        .from("examination_questions")
        .update({ helped: true })
        .eq("examination_id", params.examId)
        .eq("position", exam.state.position)
        .select("id"),
    );
    return {
      position: exam.state.position,
      explanation: question.explanation,
      answer: question.modelAnswer,
    };
  },
);
