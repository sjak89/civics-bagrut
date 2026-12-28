"use client";

import { useState } from "react";

import { routes } from "@/config/navigation";
import { AuthCard } from "@/features/auth/auth-card";
import { AuthForm } from "@/features/auth/auth-form";
import { Field } from "@/features/auth/field";
import { ResendButton } from "@/features/auth/resend-button";
import { announceAccountChange } from "@/lib/account-change";
import { PASSWORD_MIN } from "@/lib/auth/validation";

/** `canRecover` is false when a forgotten password cannot be reset by email. */
export function RegisterForm({ canRecover }: { canRecover: boolean }) {
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo) {
    return (
      <AuthCard
        title="נשאר רק לאשר את המייל"
        description={
          <p>
            שלחנו קישור אל <bdi className="font-medium text-foreground">{sentTo}</bdi>. לחיצה עליו
            מאשרת את הכתובת ומכניסה אותך לאפליקציה.
          </p>
        }
        footer={{ text: "כבר אישרת?", href: routes.login, label: "כניסה" }}
      >
        <div className="text-sm leading-relaxed text-muted-foreground">
          <p>
            לא הגיע? כדאי לבדוק גם בתיקיית הספאם. אם כבר יש לך חשבון עם הכתובת הזאת, נכנסים דרך עמוד
            הכניסה.
          </p>
          <ResendButton email={sentTo} />
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="יצירת חשבון"
      description="ההתקדמות, הציונים והחומרים שלך יישמרו בחשבון, ורק לך תהיה גישה אליהם."
      footer={{ text: "כבר יש לך חשבון?", href: routes.login, label: "כניסה" }}
    >
      <AuthForm<{ signedIn: boolean }>
        action="/api/auth/register"
        submitLabel="יצירת חשבון"
        onSuccess={({ signedIn }, { email }) => {
          if (!signedIn) return setSentTo(email);
          announceAccountChange();
          window.location.assign(routes.dashboard);
        }}
      >
        <Field label="שם" name="displayName" autoComplete="given-name" maxLength={40} />
        <Field label="מייל" name="email" type="email" autoComplete="email" inputMode="email" />
        <Field
          label="סיסמה"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={PASSWORD_MIN}
          hint={
            canRecover
              ? `${PASSWORD_MIN} תווים לפחות`
              : `${PASSWORD_MIN} תווים לפחות. כדאי לשמור אותה, כי אי אפשר לשחזר סיסמה כרגע.`
          }
        />
      </AuthForm>
    </AuthCard>
  );
}
