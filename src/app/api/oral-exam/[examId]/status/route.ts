import { after } from "next/server";
import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { gradeExam } from "@/server/oral-exam/grade";
import { requireExam } from "@/server/oral-exam/state";

export const maxDuration = 300;

/** Whether the report is ready. Also starts a grading again that stopped in the middle. */
export const POST = privateRoute<z.ZodObject, { examId: string }>(
  z.object({}),
  async ({ params, supabase }) => {
    const exam = await requireExam(supabase, params.examId);
    const isGrading = exam.status === "grading";
    if (isGrading && (!exam.grading_until || Date.parse(exam.grading_until) < Date.now())) {
      after(() => gradeExam(createAdminClient(), params.examId));
    }
    return { isGrading, error: isGrading ? exam.grading_error : null };
  },
);
