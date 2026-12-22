import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";
import { blockIdSchema } from "@/features/learn/schemas";

const schema = z.object({ position: z.number().int().min(0).max(100), blockId: blockIdSchema });

/** Remembers where the student stopped reading. Whether the lesson is completed stays as it is. */
export const PUT = privateRoute<typeof schema, { lessonId: string }>(
  schema,
  async ({ input, params, supabase, userId }) => {
    const { error } = await supabase.from("learning_progress").upsert(
      {
        user_id: userId,
        lesson_id: params.lessonId,
        last_position: input.position,
        last_block: input.blockId,
      },
      { onConflict: "user_id,lesson_id" },
    );
    if (error?.code === "42501" || error?.code === "23503") {
      throw new ApiError(404, "not_found", "השיעור לא נמצא.");
    }
    if (error) throw error;
  },
);
