import { ChevronDown } from "lucide-react";
import * as React from "react";

/** The choices of a form that most students leave as they are, with a line that says what they are. */
export function MoreOptions({
  title,
  detail,
  isOpen,
  children,
}: {
  title: string;
  detail: string;
  /** Whether it is open at first. */
  isOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details className="group/more rounded-lg bg-secondary/60" open={isOpen}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm leading-snug text-muted-foreground">{detail}</span>
        </span>
        <ChevronDown
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 group-open/more:rotate-180"
        />
      </summary>
      {children}
    </details>
  );
}
