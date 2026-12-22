import "server-only";

import { createClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

export type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * A client that skips Row Level Security. It exists for the background processing of
 * documents and lessons, which runs without a signed-in student, and for saving what the AI wrote. Never use it to read data for a page,
 * and in a request handler only after checking that the row belongs to the student.
 */
export function createAdminClient() {
  return createClient<Database>(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
