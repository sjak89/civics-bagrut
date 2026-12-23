import { publicRoute } from "@/lib/api/route";
import { authApiError } from "@/lib/auth/errors";
import { loginSchema } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";

export const POST = publicRoute(loginSchema, async ({ input }) => {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(input);
  if (error) throw authApiError(error);
});
