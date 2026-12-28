import { ArrowRight } from "lucide-react";
import * as React from "react";

import Link from "@/components/shared/link";
import { cn } from "@/lib/utils";

/** The way back at the head of an inner page. On a phone the top bar has it, unless `always`. */
export function BackLink({
  href,
  always = false,
  children,
}: {
  href: string;
  always?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      move="go-back"
      className={cn(
        "inline-flex h-11 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
        !always && "max-lg:hidden",
      )}
    >
      <ArrowRight className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
