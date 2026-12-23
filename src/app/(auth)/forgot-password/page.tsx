import type { Metadata } from "next";

import { Notice } from "@/components/shared/notice";
import { routes } from "@/config/navigation";
import { AuthCard } from "@/features/auth/auth-card";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "שחזור סיסמה" };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const expired = (await searchParams).error === "link";
  if (!env.emailsEnabled) {
    return (
      <AuthCard
        title="אי אפשר לשחזר סיסמה כרגע"
        description={
          <p>
            האתר עוד לא שולח מיילים. כדאי לבדוק אם הסיסמה שמורה בדפדפן או בטלפון. אם לא, אפשר לפתוח
            חשבון חדש עם כתובת מייל אחרת, אבל ההתקדמות מהחשבון הקודם לא תעבור אליו.
          </p>
        }
        footer={{ text: "נזכרת בסיסמה?", href: routes.login, label: "כניסה" }}
      />
    );
  }
  return (
    <ForgotPasswordForm
      notice={
        expired && (
          <Notice variant="error" className="mb-5">
            הקישור לא תקף יותר, או שכבר השתמשו בו. אפשר לבקש קישור חדש.
          </Notice>
        )
      }
    />
  );
}
