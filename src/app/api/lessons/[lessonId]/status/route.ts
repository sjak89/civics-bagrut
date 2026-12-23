import { after } from "next/server";
import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { runLessonJobs } from "@/server/jobs/lesson-runner";
import { requireLesson } from "@/server/lessons/student-actions";

export const maxDuration = 300;

/** Whether the lesson is written. Also restarts work that stopped in the middle. */
export const POST = privateRoute<z.ZodObject, { lessonId: string }>(
  z.object({}),
  async ({ params, supabase }) => {
    const { stored } = await requireLesson(supabase, params.lessonId);
    const isOpen = stored?.status === "waiting" || stored?.status === "writing";
    const now = Date.now();
    if (
      isOpen &&
      Date.parse(stored.next_attempt_at) <= now &&
      (!stored.lease_until || Date.parse(stored.lease_until) < now)
    ) {
      after(() => runLessonJobs());
    }
    // The error of an attempt that will be repeated says why the student is still waiting.
    return { isWriting: isOpen, error: stored?.last_error ?? null };
  },
);
