import { Suspense } from "react";

import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { PointsPill } from "@/components/layout/points-pill";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { ScreenTitle } from "@/components/layout/screen-title";
import { Skeleton } from "@/components/ui/skeleton";
import { services } from "@/services";

export function AppHeader() {
  return (
    <header className="app-top sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
      {/* What scrolls under the header fades out, without a line where it ends. */}
      <div
        aria-hidden
        style={{ viewTransitionName: "app-header" }}
        className="app-bar pointer-events-none absolute inset-x-0 top-0 -bottom-4 -z-10 bg-background/30 mask-linear-[to_bottom,black_60%,transparent] backdrop-blur-xl"
      />
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:justify-end lg:px-8">
        <div style={{ viewTransitionName: "app-brand" }} className="min-w-0 lg:hidden">
          <Suspense fallback={<span className="block h-11" />}>
            <ScreenTitle />
          </Suspense>
        </div>
        <div
          style={{ viewTransitionName: "app-tools" }}
          className="glass relative flex shrink-0 items-center rounded-full"
        >
          {/* With large text on a narrow phone, the name of the screen needs this room. */}
          <div className="max-[24rem]:in-data-[text-size=large]:hidden">
            <Suspense fallback={<Skeleton className="m-1 h-9 w-14 rounded-full" />}>
              <PointsPill />
            </Suspense>
          </div>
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
