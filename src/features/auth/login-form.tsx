"use client";

import Link from "@/components/shared/link";
import { routes } from "@/config/navigation";
import { AuthForm } from "@/features/auth/auth-form";
import { Field } from "@/features/auth/field";
import { ResendButton } from "@/features/auth/resend-button";
import { announceAccountChange } from "@/lib/account-change";

export function LoginForm({ next }: { next: string }) {
  return (
    <AuthForm
      action="/api/auth/login"
      submitLabel="כניסה"
      // A full page load, so nothing from a previous account stays in memory.
      onSuccess={() => {
        announceAccountChange();
        window.location.assign(next);
      }}
      renderFailure={({ code }, { email }) =>
        code === "email_not_confirmed" && <ResendButton email={email} />
      }
    >
      <Field label="מייל" name="email" type="email" autoComplete="email" inputMode="email" />
      <div>
        <Field label="סיסמה" name="password" type="password" autoComplete="current-password" />
        <Link
          href={routes.forgotPassword}
          className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          שכחתי את הסיסמה
        </Link>
      </div>
    </AuthForm>
  );
}
