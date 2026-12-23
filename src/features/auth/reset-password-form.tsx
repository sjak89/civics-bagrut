"use client";

import { routes } from "@/config/navigation";
import { AuthForm } from "@/features/auth/auth-form";
import { Field } from "@/features/auth/field";
import { PASSWORD_MIN } from "@/lib/auth/validation";

export function ResetPasswordForm() {
  return (
    <AuthForm
      action="/api/auth/password"
      submitLabel="שמירת הסיסמה"
      onSuccess={() => window.location.assign(routes.dashboard)}
    >
      <Field
        label="סיסמה חדשה"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        hint={`${PASSWORD_MIN} תווים לפחות. במכשירים אחרים צריך יהיה להתחבר מחדש.`}
      />
    </AuthForm>
  );
}
