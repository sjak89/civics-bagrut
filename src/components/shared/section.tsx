import * as React from "react";
import { ChevronLeft } from "lucide-react";

import Link from "@/components/shared/link";
import { cn } from "@/lib/utils";

export function Section({
  title,
  link,
  className,
  children,
}: {
  title: string;
  link?: { href: string; label: string };
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        {link && (
          <Link
            href={link.href}
            prefetch
            className="-me-3 inline-flex h-11 items-center gap-1 rounded-md px-3 text-sm font-medium text-primary transition-colors hover:bg-primary-soft"
          >
            {link.label}
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
