import * as React from "react";

import { AppHeader } from "@/components/layout/app-header";
import { Aurora } from "@/components/layout/aurora";
import { KeepFresh } from "@/components/layout/keep-fresh";
import { MobileNav } from "@/components/layout/mobile-nav";
import { PageMotion } from "@/components/layout/page-motion";
import { Sidebar } from "@/components/layout/sidebar";
import { StudyTimer } from "@/components/layout/study-timer";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Aurora />
      <a
        href="#main"
        className="fixed start-4 top-4 z-60 -translate-y-24 rounded-md bg-navy px-4 py-3 text-white transition-transform focus:translate-y-0"
      >
        דילוג לתוכן
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-3 pb-mobile-nav outline-none sm:px-6 lg:px-8 lg:pt-4 lg:pb-14"
        >
          <PageMotion>{children}</PageMotion>
        </main>
      </div>
      <MobileNav />
      <React.Suspense>
        <StudyTimer />
        <KeepFresh />
      </React.Suspense>
    </div>
  );
}
