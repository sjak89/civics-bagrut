import type { Metadata } from "next";
import { connection } from "next/server";

import { RegisterForm } from "@/features/auth/register-form";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "הרשמה" };

export default async function RegisterPage() {
  // Read the setting when the page is opened, not when the app is built.
  await connection();
  return <RegisterForm canRecover={env.emailsEnabled} />;
}
