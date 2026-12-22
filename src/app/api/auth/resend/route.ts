import { publicRoute } from "@/lib/api/route";
import { authApiError } from "@/lib/auth/errors";
import { emailSchema } from "@/lib/auth/validation";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Sends the confirmation email again. */
export const POST = publicRoute(emailSchema, async ({ input }) => {
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: input.email,
    options: { emailRedirectTo: `${env.siteUrl}/auth/confirm` },
  });
  if (error) throw authApiError(error);
});
