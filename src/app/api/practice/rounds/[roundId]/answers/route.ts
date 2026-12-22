import { z } from "zod";

import { answerSchema } from "@/features/practice/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { askAi } from "@/server/ai/client";
import { answerItem } from "@/server/practice/answers";
import { toResult } from "@/services/supabase/practice";
import type { PracticeResult } from "@/types/domain";

export const maxDuration = 100;

/**
 * Saves and grades one answer. The right solution leaves the server only here, after the
 * answer was saved.
 */
export const POST = privateRoute<typeof answerSchema, { roundId: string }>(
  answerSchema,
  async ({
    input,
    params,
    supabase,
    userId,
  }): Promise<{ result: PracticeResult; gradingError: string | null }> => {
    if (!z.uuid().safeParse(params.roundId).success) {
      throw new ApiError(404, "not_found", "התרגול לא נמצא.");
    }
    const { item, answer, gradingError } = await answerItem({
      supabase,
      db: createAdminClient(),
      userId,
      sessionId: params.roundId,
      position: input.position,
      answer: input.answer,
      ask: askAi,
    });
    return { result: await toResult(item, answer), gradingError };
  },
);
