import type { Metadata } from "next";

import { AuthCard } from "@/features/auth/auth-card";
import { ResetPasswordForm } from "@/features/auth/reset-password-form";

export const metadata: Metadata = { title: "סיסמה חדשה" };

export default function ResetPasswordPage() {
  return (
    <AuthCard title="בחירת סיסמה חדשה">
      <ResetPasswordForm />
    </AuthCard>
  );
}
