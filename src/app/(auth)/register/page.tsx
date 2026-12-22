import type { Metadata } from "next";

import { RegisterForm } from "@/features/auth/register-form";

export const metadata: Metadata = { title: "הרשמה" };

export default function RegisterPage() {
  return <RegisterForm />;
}
