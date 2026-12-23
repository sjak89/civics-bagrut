import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { toApiError } from "@/server/ai/api-error";
import { askAi } from "@/server/ai/client";
import { gradeWaiting } from "@/server/practice/answers";

export const maxDuration = 100;

/** Grades the oldest answers that were saved while the AI was not available. */
export const POST = privateRoute(z.object({}), async ({ userId }) => {
  try {
    return { graded: await gradeWaiting(createAdminClient(), userId, askAi) };
  } catch (error) {
    throw error instanceof ApiError ? error : toApiError(error, "Grading waiting answers");
  }
});
