import type { Metadata } from "next";

import { Notice } from "@/components/shared/notice";
import { routes } from "@/config/navigation";
import { AuthCard } from "@/features/auth/auth-card";
import { LoginForm } from "@/features/auth/login-form";
import { safeNextPath } from "@/lib/auth/validation";

export const metadata: Metadata = { title: "כניסה" };

const errors: Record<string, string> = {
  link: "הקישור לא תקף יותר, או שכבר השתמשו בו. אם הכתובת כבר אושרה, אפשר פשוט להיכנס.",
  account: "החשבון לא נמצא. אפשר להיכנס עם חשבון אחר או להירשם מחדש.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  const message = typeof error === "string" ? errors[error] : undefined;
  return (
    <AuthCard
      title="טוב לראות אותך"
      description="נכנסים וממשיכים מהמקום שבו עצרת."
      footer={{ text: "עוד אין לך חשבון?", href: routes.register, label: "הרשמה" }}
    >
      {message && (
        <Notice variant="error" className="mb-5">
          {message}
        </Notice>
      )}
      <LoginForm next={safeNextPath(next)} />
    </AuthCard>
  );
}
