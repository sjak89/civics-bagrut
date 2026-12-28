import * as React from "react";

import { cn } from "@/lib/utils";

/** A drawing on a small coloured tile. The colour tells neighbours apart, and has no other meaning. */
export function IconTile({
  hue,
  className,
  children,
}: {
  hue: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      aria-hidden
      style={{ "--hue": hue } as React.CSSProperties}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-[32%] text-white shadow-lift poster [&>svg]:size-5",
        className,
      )}
    >
      {children}
    </span>
  );
}
