import { ArrowRight } from "lucide-react";
import * as React from "react";

import Link from "@/components/shared/link";

/** The way back at the head of an inner page. On a phone the top bar has it. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      move="go-back"
      className="inline-flex h-11 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground max-lg:hidden"
    >
      <ArrowRight className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
