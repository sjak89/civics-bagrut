import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";
import { unwrap } from "@/lib/supabase/result";

/** Deletes an examination with its transcript and report. */
export const DELETE = privateRoute<z.ZodObject, { examId: string }>(
  z.object({}),
  async ({ params, supabase }) => {
    const deleted = z.uuid().safeParse(params.examId).success
      ? unwrap(
          await supabase.from("oral_examinations").delete().eq("id", params.examId).select("id"),
        )
      : [];
    if (deleted.length === 0) throw new ApiError(404, "not_found", "הבחינה לא נמצאה.");
  },
);
