import { z } from "zod";

/** Shared by the forms and the API routes, so both give the same Hebrew messages. */
export const PASSWORD_MIN = 8;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("כתובת המייל לא תקינה.").max(254, "כתובת המייל ארוכה מדי."));
// bcrypt ignores everything after 72 bytes, and a Hebrew letter takes two.
const newPassword = z
  .string()
  .min(PASSWORD_MIN, `הסיסמה צריכה להיות באורך ${PASSWORD_MIN} תווים לפחות.`)
  .refine((value) => new TextEncoder().encode(value).length <= 72, "הסיסמה ארוכה מדי.");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "צריך להזין סיסמה.").max(200, "הסיסמה ארוכה מדי."),
});
export const registerSchema = z.object({
  displayName: z.string().trim().min(1, "איך לקרוא לך?").max(40, "השם ארוך מדי."),
  email,
  password: newPassword,
});
export const emailSchema = z.object({ email });
export const newPasswordSchema = z.object({ password: newPassword });

/** Only paths inside this app are accepted as a place to return to after login. */
export function safeNextPath(value: unknown) {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value) || /[\\\s]/.test(value)) return "/";
  return value;
}
