import { z } from "zod";

import { newMarkSchema } from "@/features/learn/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { unwrap } from "@/lib/supabase/result";

/** Saves a bookmark or a highlight. Saving the same one twice returns the first. */
export const POST = privateRoute<typeof newMarkSchema, { lessonId: string }>(
  newMarkSchema,
  async ({ input, params, supabase, userId }) => {
    const row = {
      user_id: userId,
      lesson_id: params.lessonId,
      kind: input.kind,
      block_id: input.blockId,
      text: input.text,
    };
    const { error } = await supabase.from("lesson_marks").insert(row);
    if (error?.code === "42501" || error?.code === "23503") {
      throw new ApiError(404, "not_found", "השיעור לא נמצא.");
    }
    if (error && error.code !== "23505") throw error;
    return supabase.from("lesson_marks").select("id").match(row).single().then(unwrap);
  },
);

const removeSchema = z.object({ id: z.uuid() });

export const DELETE = privateRoute<typeof removeSchema, { lessonId: string }>(
  removeSchema,
  async ({ input, params, supabase }) => {
    unwrap(
      await supabase
        .from("lesson_marks")
        .delete()
        .eq("id", input.id)
        .eq("lesson_id", params.lessonId),
    );
  },
);
