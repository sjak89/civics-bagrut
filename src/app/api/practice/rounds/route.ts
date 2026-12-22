import { roundSchema } from "@/features/practice/schemas";
import { privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { askAi } from "@/server/ai/client";
import { createRound } from "@/server/practice/rounds";

/** Writing new questions takes most of this time. */
export const maxDuration = 120;

/** Puts a new round together, and lets the AI write the questions that are missing. */
export const POST = privateRoute(roundSchema, async ({ input, userId }) => ({
  id: await createRound(createAdminClient(), userId, input, askAi),
}));
