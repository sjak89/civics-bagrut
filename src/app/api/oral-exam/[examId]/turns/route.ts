import { saveTurnsSchema } from "@/features/oral-exam/schemas";
import { privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireExam, saveTurns } from "@/server/oral-exam/state";

/** Saves what was said, so that a closed page or a lost connection does not lose it. */
export const POST = privateRoute<typeof saveTurnsSchema, { examId: string }>(
  saveTurnsSchema,
  async ({ input, params, supabase }) => {
    await requireExam(supabase, params.examId);
    await saveTurns(createAdminClient(), params.examId, input.turns);
  },
);
