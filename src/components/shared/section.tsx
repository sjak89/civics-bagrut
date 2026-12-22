import * as React from "react";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";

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
    <section className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">{title}</h2>
        {link && (
          <Link
            href={link.href}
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
