import "server-only";

/**
 * Server settings. None of them has the NEXT_PUBLIC_ prefix, so Next.js never puts
 * them in browser code: the browser talks only to this app, and this app talks to
 * Supabase. The app does not use a secret (service role) key at all.
 */
function required(name: "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY" | "SITE_URL") {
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
  /** The public address of the app, without a trailing slash. */
  get siteUrl() {
    return required("SITE_URL").replace(/\/+$/, "");
  },
  /** False when Supabase cannot send emails to students, so the UI does not promise one. */
  get emailsEnabled() {
    return process.env.EMAILS_ENABLED?.trim().toLowerCase() !== "false";
  },
};
