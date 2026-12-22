import { after } from "next/server";
import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { runLessonJobs } from "@/server/jobs/lesson-runner";
import { requireLesson } from "@/server/lessons/student-actions";

export const maxDuration = 300;

/** Asks for the text of a lesson: the first one, a new try, or an update with new material. */
export const POST = privateRoute<z.ZodObject, { lessonId: string }>(
  z.object({}),
  async ({ params, supabase, userId }) => {
    const { sourceKey, stored } = await requireLesson(supabase, params.lessonId);
    if (!sourceKey) {
      throw new ApiError(409, "no_material", "אין עדיין בחומרים שלך מידע על הנושא הזה.");
    }
    const isOpen = stored?.status === "waiting" || stored?.status === "writing";
    const isCurrent = stored?.status === "ready" && stored.source_key === sourceKey;
    if (isCurrent) return;
    if (!isOpen) {
      const admin = createAdminClient();
      const queued = {
        status: "waiting",
        attempts: 0,
        last_error: null,
        next_attempt_at: new Date().toISOString(),
      };
      unwrap(
        stored
          ? await admin
              .from("lesson_contents")
              .update(queued)
              .eq("user_id", userId)
              .eq("lesson_id", params.lessonId)
              .in("status", ["ready", "failed"])
          : await admin
              .from("lesson_contents")
              .upsert(
                { ...queued, user_id: userId, lesson_id: params.lessonId },
                { onConflict: "user_id,lesson_id", ignoreDuplicates: true },
              ),
      );
    }
    after(() => runLessonJobs());
  },
);
