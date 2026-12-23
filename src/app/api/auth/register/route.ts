import { publicRoute } from "@/lib/api/route";
import { authApiError } from "@/lib/auth/errors";
import { registerSchema } from "@/lib/auth/validation";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const POST = publicRoute(registerSchema, async ({ input }) => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { display_name: input.displayName },
      emailRedirectTo: `${env.siteUrl}/auth/confirm`,
    },
  });
  // With email confirmation, do not reveal that an address already has an account.
  // Without it, no email will explain what happened, so say it here.
  const hideTaken = env.emailsEnabled && error?.code === "user_already_exists";
  if (error && !hideTaken) throw authApiError(error);
  return { signedIn: Boolean(data.session) };
});
