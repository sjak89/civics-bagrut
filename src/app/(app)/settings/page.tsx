import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { SettingsForm } from "@/features/settings/settings-form";

export const metadata: Metadata = { title: "הגדרות" };

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="הגדרות" description="השינויים נשמרים מיד, בדפדפן הזה בלבד." />
      <SettingsForm />
    </div>
  );
}
