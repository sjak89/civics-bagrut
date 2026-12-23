import { ArrowRight } from "lucide-react";
import Link from "next/link";
import * as React from "react";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowRight className="size-4" aria-hidden />
      {children}
    </Link>
  );
}
