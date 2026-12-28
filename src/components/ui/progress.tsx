import * as React from "react";

import { cn } from "@/lib/utils";

/** Fills from the inline start, so it grows right-to-left in Hebrew. */
function Progress({
  value,
  label,
  className,
  indicatorClassName,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  value: number;
  label: string;
  indicatorClassName?: string;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      data-slot="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-track", className)}
      {...props}
    >
      <div
        className={cn(
          "h-full bar-fill rounded-full transition-[width] duration-700 ease-out-soft",
          indicatorClassName ?? "bg-linear-to-l from-primary to-ai",
        )}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export { Progress };
