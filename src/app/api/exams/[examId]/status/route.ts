import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { followExam } from "@/server/exams/student-actions";

export const maxDuration = 300;

/** How far the writing or the grading is. */
export const POST = privateRoute<z.ZodObject, { examId: string }>(
  z.object({}),
  ({ params, supabase }) => followExam(supabase, params.examId),
);
