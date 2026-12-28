import { Suspense } from "react";

import { Brand } from "@/components/layout/brand";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { PointsPill } from "@/components/layout/points-pill";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { services } from "@/services";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:justify-end lg:px-8">
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="flex items-center gap-1">
          <Suspense fallback={<Skeleton className="m-1 h-9 w-14 rounded-full" />}>
            <PointsPill />
          </Suspense>
          <Suspense fallback={<Skeleton className="m-1 size-9 rounded-full" />}>
            <Notifications />
          </Suspense>
          <Suspense fallback={<Skeleton className="m-1 size-9 rounded-full sm:w-28" />}>
            <Profile />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function Notifications() {
  return <NotificationsMenu notifications={await services.analytics.getNotifications()} />;
}

async function Profile() {
  return <ProfileMenu profile={await services.profile.getProfile()} />;
}
