import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";

const schema = z.object({ answers: z.array(z.number().int().min(0).max(9)).min(1).max(30) });

/** Grades the check at the end of a lesson. The database compares the answers with the lesson. */
export const POST = privateRoute<typeof schema, { lessonId: string }>(
  schema,
  async ({ input, params, supabase }) => {
    const { data, error } = await supabase.rpc("record_lesson_check", {
      p_lesson_id: params.lessonId,
      p_answers: input.answers,
    });
    if (error?.code === "23503") throw new ApiError(404, "not_found", "השיעור לא נמצא.");
    if (error?.code === "22023") {
      throw new ApiError(409, "changed", "השיעור התעדכן בינתיים. צריך לרענן את העמוד.");
    }
    if (error) throw error;
    return { score: data };
  },
);
