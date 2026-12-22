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
  // Do not reveal that an address already has an account.
  if (error && error.code !== "user_already_exists") throw authApiError(error);
  return { signedIn: Boolean(data.session) };
});
