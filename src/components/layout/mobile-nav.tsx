"use client";

import { ChevronLeft, Ellipsis } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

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
  "flex h-16 w-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors focus-visible:-outline-offset-4";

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

  return (
    <nav
      aria-label="ניווט תחתון"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl in-data-[keyboard=open]:hidden lg:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {mobilePrimaryNav.map(({ href, label, shortLabel, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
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
