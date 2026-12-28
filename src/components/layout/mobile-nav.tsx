"use client";

import { ChevronLeft, Ellipsis } from "lucide-react";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

import Link from "@/components/shared/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { isActivePath, mobileMoreNav, mobilePrimaryNav } from "@/config/navigation";
import { cn } from "@/lib/utils";

const itemStyles =
  "relative flex h-16 w-full flex-col items-center justify-center gap-1 rounded-full text-[0.6875rem] font-medium transition-[color,scale] duration-300 ease-spring focus-visible:-outline-offset-4 active:scale-90";

export function MobileNav() {
  return (
    <Suspense fallback={<MobileNavBar pathname={null} />}>
      <ActiveMobileNav />
    </Suspense>
  );
}

function ActiveMobileNav() {
  return <MobileNavBar pathname={usePathname()} />;
}

function MobileNavBar({ pathname }: { pathname: string | null }) {
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => pathname !== null && isActivePath(pathname, href);
  const moreActive = mobileMoreNav.some((item) => isActive(item.href));
  const primaryIndex = mobilePrimaryNav.findIndex((item) => isActive(item.href));
  const place = primaryIndex >= 0 ? primaryIndex : moreActive ? mobilePrimaryNav.length : null;

  return (
    <nav
      aria-label="ניווט תחתון"
      style={{ viewTransitionName: "app-nav" }}
      className="app-bar fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-full bg-[#1d1d28]/75 p-1 shadow-pop ring-1 ring-white/10 backdrop-blur-2xl backdrop-saturate-150 in-data-[keyboard=open]:hidden lg:hidden"
    >
      <ul className="relative grid grid-cols-5">
        {/* The light under the chosen item slides from one to the next, from right to left. */}
        <li
          aria-hidden
          className={cn(
            "absolute inset-y-0 start-0 w-1/5 rounded-full bg-white/12 transition-[translate,opacity] duration-500 ease-spring",
            place === null && "opacity-0",
          )}
          style={{ translate: `${(place ?? 0) * -100}% 0` }}
        />
        {mobilePrimaryNav.map(({ href, label, shortLabel, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              move="go-tab"
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(itemStyles, isActive(href) ? "text-primary" : "text-muted-foreground")}
            >
              <Icon className="size-6" strokeWidth={isActive(href) ? 2.25 : 1.8} aria-hidden />
              {shortLabel ?? label}
            </Link>
          </li>
        ))}
        <li>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger
              className={cn(itemStyles, moreActive ? "text-primary" : "text-muted-foreground")}
            >
              <Ellipsis className="size-6" strokeWidth={moreActive ? 2.25 : 1.8} aria-hidden />
              עוד
            </DialogTrigger>
            <DialogContent side="bottom">
              <DialogTitle>עוד באפליקציה</DialogTitle>
              <DialogDescription className="sr-only">קישורים לשאר העמודים</DialogDescription>
              <ul className="mt-4 divide-y">
                {mobileMoreNav.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={() => setOpen(false)}
                      aria-current={isActive(href) ? "page" : undefined}
                      className={cn(
                        "flex h-14 items-center gap-3 text-base font-medium",
                        isActive(href) && "text-primary",
                      )}
                    >
                      <Icon className="size-5 text-primary" aria-hidden />
                      <span className="flex-1">{label}</span>
                      <ChevronLeft className="size-4 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </DialogContent>
          </Dialog>
        </li>
      </ul>
    </nav>
  );
}
