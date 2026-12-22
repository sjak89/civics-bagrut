import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { unwrapExam } from "@/server/exams/student-actions";

/** Starts the clock. It runs in the database, so closing the page does not stop it. */
export const POST = privateRoute<z.ZodObject, { examId: string }>(
  z.object({}),
  async ({ params, supabase }) => {
    unwrapExam(await supabase.rpc("start_written_exam", { p_exam_id: params.examId }));
  },
);
