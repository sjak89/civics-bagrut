import { X } from "lucide-react";
import * as React from "react";

import Link from "@/components/shared/link";
import { cn } from "@/lib/utils";

/**
 * The X that leaves whatever is open. It is always in the top corner at the end of the line. The
 * circle is small, and the area that answers a thumb is 44px.
 */
export function CloseButton({
  href,
  className,
  "aria-label": label = "סגירה",
  ...props
}: React.ComponentProps<"button"> & { href?: string }) {
  const styles = cn(
    "group/close grid size-11 shrink-0 place-items-center rounded-full text-foreground",
    className,
  );
  const mark = (
    <span className="grid size-8 place-items-center rounded-full bg-white/14 backdrop-blur-md transition-[background-color,scale] duration-200 group-hover/close:bg-white/24 group-active/close:scale-90 group-active/close:bg-white/30">
      <X className="size-4.5" strokeWidth={2.25} aria-hidden />
    </span>
  );
  return href ? (
    <Link href={href} aria-label={label} className={styles}>
      {mark}
    </Link>
  ) : (
    <button type="button" aria-label={label} className={styles} {...props}>
      {mark}
    </button>
  );
}
