"use client";

import { useState } from "react";

import { routes } from "@/config/navigation";
import { AuthCard } from "@/features/auth/auth-card";
import { AuthForm } from "@/features/auth/auth-form";
import { Field } from "@/features/auth/field";

const footer = { text: "נזכרת בסיסמה?", href: routes.login, label: "כניסה" };

export function ForgotPasswordForm({ notice }: { notice?: React.ReactNode }) {
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo) {
    return (
      <AuthCard
        title="כדאי לבדוק את המייל"
        description={
          <p>
            אם יש חשבון עם הכתובת <bdi className="font-medium text-foreground">{sentTo}</bdi>, נשלח
            אליה קישור לבחירת סיסמה חדשה. הקישור תקף לשעה.
          </p>
        }
        footer={footer}
      />
    );
  }

  return (
    <AuthCard
      title="שכחת את הסיסמה?"
      description="נשלח למייל שלך קישור לבחירת סיסמה חדשה."
      footer={footer}
    >
      {notice}
      <AuthForm
        action="/api/auth/recover"
        submitLabel="שליחת קישור"
        onSuccess={(_, { email }) => setSentTo(email)}
      >
        <Field label="מייל" name="email" type="email" autoComplete="email" inputMode="email" />
      </AuthForm>
    </AuthCard>
  );
}
