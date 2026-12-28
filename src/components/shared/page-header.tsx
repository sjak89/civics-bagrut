import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * The heading of a page. With `inBar`, the top bar of a phone already shows the title
 * (`ScreenTitle`), so there the heading is only for screen readers.
 */
export function PageHeader({
  title,
  description,
  actions,
  inBar = false,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  inBar?: boolean;
}) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        inBar && !actions && "max-lg:sr-only",
      )}
    >
      <div className={cn(inBar && "max-lg:sr-only")}>
        <h1 className="text-[1.75rem] leading-[1.12] font-extrabold tracking-tight sm:text-[2.75rem]">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-[60ch] leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2 sm:shrink-0">{actions}</div>}
    </header>
  );
}
