import { ApiError, publicRoute } from "@/lib/api/route";
import { authApiError } from "@/lib/auth/errors";
import { emailSchema } from "@/lib/auth/validation";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Sends a password reset link. The answer is the same whether or not the account exists. */
export const POST = publicRoute(emailSchema, async ({ input }) => {
  if (!env.emailsEnabled) {
    throw new ApiError(503, "emails_disabled", "אי אפשר לשחזר סיסמה במייל כרגע.");
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(input.email, {
    redirectTo: `${env.siteUrl}/auth/confirm?type=recovery`,
  });
  if (error) throw authApiError(error);
});
