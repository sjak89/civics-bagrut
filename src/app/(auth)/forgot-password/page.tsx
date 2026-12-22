import type { Metadata } from "next";

import { Notice } from "@/components/shared/notice";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export const metadata: Metadata = { title: "שחזור סיסמה" };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const expired = (await searchParams).error === "link";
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
