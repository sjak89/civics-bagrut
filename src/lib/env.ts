import "server-only";

/**
 * Server settings. None of them has the NEXT_PUBLIC_ prefix, so Next.js never puts
 * them in browser code: the browser talks only to this app, and this app talks to
 * Supabase. The secret (service role) key is read only in `src/lib/supabase/admin.ts`.
 */
function required(
  name: "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY" | "SUPABASE_SECRET_KEY" | "SITE_URL",
) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

export const env = {
  get supabaseUrl() {
    return required("SUPABASE_URL");
  },
  get supabaseKey() {
    const key = required("SUPABASE_PUBLISHABLE_KEY");
    if (key.startsWith("sb_secret_")) {
      throw new Error("SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable key.");
    }
    return key;
  },
  /** Skips Row Level Security. Only the background processing of documents may use it. */
  get supabaseSecretKey() {
    return required("SUPABASE_SECRET_KEY");
  },
  /** The public address of the app, without a trailing slash. Vercel tells it by itself. */
  get siteUrl() {
    const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
    if (!SITE_URL?.trim() && VERCEL_PROJECT_PRODUCTION_URL) {
      return `https://${VERCEL_PROJECT_PRODUCTION_URL}`;
    }
    return required("SITE_URL").replace(/\/+$/, "");
  },
  /** Opens `/api/jobs/run`. Vercel sends CRON_SECRET with its daily call, so one of them is enough. */
  get jobsSecret() {
    return process.env.JOBS_SECRET?.trim() || process.env.CRON_SECRET?.trim() || null;
  },
  /** False when Supabase cannot send emails to students, so the UI does not promise one. */
  get emailsEnabled() {
    return process.env.EMAILS_ENABLED?.trim().toLowerCase() !== "false";
  },
};
