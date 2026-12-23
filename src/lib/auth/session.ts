import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { routes } from "@/config/navigation";
import { createClient } from "@/lib/supabase/server";

/** The verified student of this request, or null. Checked once per request. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error && error.name === "AuthRetryableFetchError") throw error;
  if (!data?.claims.sub) return null;
  return { supabase, userId: data.claims.sub, claims: data.claims };
});

/** For pages and services: signed-out visitors go to the login page. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect(routes.login);
  return session;
}
