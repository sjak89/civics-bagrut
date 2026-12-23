import { after } from "next/server";
import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { unwrapExam } from "@/server/exams/student-actions";
import { runExamJobs } from "@/server/jobs/exam-runner";

export const maxDuration = 300;

/** Hands the exam in, and grades it in the background. */
export const POST = privateRoute<z.ZodObject, { examId: string }>(
  z.object({}),
  async ({ params, supabase }) => {
    unwrapExam(await supabase.rpc("submit_written_exam", { p_exam_id: params.examId }));
    after(() => runExamJobs());
  },
);
