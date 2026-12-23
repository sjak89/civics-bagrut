import "server-only";

import type { AuthError } from "@supabase/supabase-js";

import { ApiError } from "@/lib/api/route";

const known: Record<string, [status: number, message: string]> = {
  invalid_credentials: [401, "המייל או הסיסמה לא נכונים."],
  email_not_confirmed: [403, "הכתובת עוד לא אושרה. צריך ללחוץ על הקישור שנשלח במייל."],
  user_already_exists: [409, "כבר יש חשבון עם הכתובת הזאת. אפשר להיכנס דרך עמוד הכניסה."],
  user_banned: [403, "החשבון חסום."],
  signup_disabled: [403, "ההרשמה סגורה כרגע."],
  email_address_invalid: [400, "אי אפשר להירשם עם כתובת המייל הזאת."],
  email_address_not_authorized: [400, "אי אפשר לשלוח מייל לכתובת הזאת."],
  weak_password: [400, "הסיסמה קלה מדי לניחוש. כדאי לבחור אחרת."],
  same_password: [400, "הסיסמה החדשה זהה לקודמת."],
  over_email_send_rate_limit: [429, "נשלח מייל לפני רגע. אפשר לנסות שוב בעוד כמה דקות."],
  over_request_rate_limit: [429, "היו יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות."],
};

/** Turns a Supabase Auth error into a Hebrew message, and logs the unexpected ones. */
export function authApiError(error: AuthError) {
  const match = error.code ? known[error.code] : undefined;
  if (match) return new ApiError(match[0], error.code!, match[1]);
  console.error("Supabase Auth error", error.code, error.status, error.message);
  return new ApiError(502, "auth_unavailable", "שירות ההתחברות לא זמין כרגע. אפשר לנסות שוב.");
}
