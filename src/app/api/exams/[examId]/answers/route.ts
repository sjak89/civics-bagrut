import { z } from "zod";

import { savedAnswerSchema } from "@/features/simulator/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { unwrapExam } from "@/server/exams/student-actions";

const schema = z.object({ answers: z.array(savedAnswerSchema).min(1).max(60) });

/** Saves the answers that changed. */
export const PUT = privateRoute<typeof schema, { examId: string }>(
  schema,
  async ({ input, params, supabase }) => {
    const saved = unwrapExam(
      await supabase.rpc("save_written_answers", {
        p_exam_id: params.examId,
        p_answers: input.answers,
      }),
    );
    if (!saved) {
      throw new ApiError(409, "closed", "הבחינה כבר הוגשה או שהזמן נגמר, והשינוי לא נשמר.");
    }
  },
);
