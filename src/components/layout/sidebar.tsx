"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { Brand } from "@/components/layout/brand";
import { isActivePath, sidebarSections } from "@/config/navigation";
import { cn } from "@/lib/utils";

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-66 shrink-0 flex-col overflow-y-auto border-e bg-card px-4 py-5 lg:flex">
      <div className="px-2">
        <Brand />
      </div>
      {/* usePathname can suspend on routes that were not prerendered. */}
      <Suspense fallback={<SidebarLinks pathname={null} />}>
        <ActiveSidebarLinks />
      </Suspense>
    </aside>
  );
}

function ActiveSidebarLinks() {
  return <SidebarLinks pathname={usePathname()} />;
}

function SidebarLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="ניווט ראשי" className="mt-7 space-y-6">
      {sidebarSections.map((section, index) => (
        <div key={section.title ?? index}>
          {section.title && (
            <p className="mb-1.5 px-3 text-[0.8125rem] font-medium text-muted-foreground">
              {section.title}
            </p>
          )}
          <ul className="space-y-0.5">
            {section.items.map(({ href, label, icon: Icon }) => {
              const active = pathname !== null && isActivePath(pathname, href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] font-medium transition-colors duration-200",
                      active
                        ? "bg-primary-soft text-primary"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    <Icon
                      className="size-5 shrink-0"
                      strokeWidth={active ? 2.25 : 1.9}
                      aria-hidden
                    />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
