import { ApiError, privateRoute } from "@/lib/api/route";
import { authApiError } from "@/lib/auth/errors";
import { newPasswordSchema } from "@/lib/auth/validation";

/**
 * Sets a new password after a reset link. A session that began with a password is
 * refused, so someone who finds an open computer cannot take over the account.
 */
export const POST = privateRoute(newPasswordSchema, async ({ input, supabase, claims }) => {
  const methods = (claims.amr ?? []).map((entry) =>
    typeof entry === "string" ? entry : entry.method,
  );
  if (methods.length === 0 || methods.includes("password")) {
    throw new ApiError(403, "reset_link_required", "צריך לפתוח את הקישור שנשלח במייל.");
  }
  const { error } = await supabase.auth.updateUser({ password: input.password });
  if (error) throw authApiError(error);
  const { error: signOutError } = await supabase.auth.signOut({ scope: "others" });
  if (signOutError) console.error("Sign out other devices", signOutError.message);
});
