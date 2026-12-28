import { ChevronDown } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

/** A closed box with one line about what is inside. Without JavaScript it opens as well. */
export function Disclosure({
  id,
  icon,
  title,
  detail,
  className,
  isOpen,
  children,
}: {
  id?: string;
  icon?: React.ReactNode;
  title: string;
  detail?: React.ReactNode;
  className?: string;
  /** Whether it is open at first. */
  isOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      id={id}
      open={isOpen}
      className={cn("group/box scroll-mt-24 rounded-xl bg-card/75 shadow-card", className)}
    >
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3.5 rounded-xl px-4 py-3 transition-colors hover:bg-accent sm:px-5 [&::-webkit-details-marker]:hidden">
        {icon && (
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary [&>svg]:size-5"
          >
            {icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="leading-snug font-semibold">{title}</h2>
          {detail && <span className="mt-0.5 block text-sm text-muted-foreground">{detail}</span>}
        </div>
        <ChevronDown
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 ease-out-soft group-open/box:rotate-180"
        />
      </summary>
      {children}
    </details>
  );
}
