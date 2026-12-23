import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";

export const PUT = privateRoute<z.ZodObject<{ completed: z.ZodBoolean }>, { lessonId: string }>(
  z.object({ completed: z.boolean() }),
  async ({ input, params, supabase, userId }) => {
    const { error } = await supabase.from("learning_progress").upsert(
      {
        user_id: userId,
        lesson_id: params.lessonId,
        status: input.completed ? "completed" : "in_progress",
      },
      { onConflict: "user_id,lesson_id" },
    );
    // The policy refuses lessons that do not exist or that belong to someone else.
    if (error?.code === "42501" || error?.code === "23503") {
      throw new ApiError(404, "not_found", "השיעור לא נמצא.");
    }
    if (error) throw error;
  },
);
