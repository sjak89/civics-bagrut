import "server-only";

import type { CookieOptions } from "@supabase/ssr";

import { env } from "@/lib/env";

/** Session cookies are out of reach for browser scripts and for other sites. */
export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: env.siteUrl.startsWith("https://"),
  };
}
