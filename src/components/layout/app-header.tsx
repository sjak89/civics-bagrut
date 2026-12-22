import { Brand } from "@/components/layout/brand";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { DemoBadge } from "@/components/shared/demo-badge";
import { services } from "@/services";

export async function AppHeader() {
  const notifications = await services.learning.getNotifications();
  return (
    <header className="sticky top-0 z-30 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="lg:hidden">
          <Brand />
        </div>
        <DemoBadge className="hidden lg:inline-flex" />
        <div className="flex items-center gap-1">
          <NotificationsMenu notifications={notifications} />
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
