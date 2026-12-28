import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { SettingsForm } from "@/features/settings/settings-form";
import { services } from "@/services";

export const metadata: Metadata = { title: "הגדרות" };

export default async function SettingsPage() {
  const { preferences } = await services.profile.getProfile();
  return (
    <div className="space-y-6">
      <PageHeader
        inBar
        title="הגדרות"
        description="השינויים נשמרים בחשבון שלך ומופיעים בכל מכשיר."
      />
      <SettingsForm initial={preferences} />
    </div>
  );
}
