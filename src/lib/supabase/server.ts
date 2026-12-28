import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { env } from "@/lib/env";
import { sessionCookieOptions } from "@/lib/supabase/cookies";
import type { Database } from "@/lib/supabase/database.types";

/**
 * A Supabase client that acts as the signed-in student. Row Level Security applies to
 * everything it does. Create one per request and never share it.
 */
export async function createClient() {
  // The client compares token expiry with the clock, so it must never run in a prerender. It
  // does not, because a prerender has no cookies and waits here.
  const cookieStore = await cookies();
  return createServerClient<Database>(env.supabaseUrl, env.supabaseKey, {
    cookieOptions: sessionCookieOptions(),
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(items) {
        try {
          items.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components cannot set cookies. The proxy already refreshed the session.
        }
      },
    },
  });
}
