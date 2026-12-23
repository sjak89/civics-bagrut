import * as React from "react";
import { CircleAlert, CircleCheck, FlaskConical, PlugZap, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const variants: Record<
  "sample" | "disconnected" | "error" | "success",
  { icon: LucideIcon; className: string }
> = {
  sample: { icon: FlaskConical, className: "bg-warning-soft text-warning" },
  disconnected: { icon: PlugZap, className: "bg-ai-soft text-ai" },
  error: { icon: CircleAlert, className: "bg-destructive-soft text-destructive" },
  success: { icon: CircleCheck, className: "bg-success-soft text-success" },
};

/** Says plainly what is sample data, what is not connected yet, or what went wrong. */
export function Notice({
  variant,
  children,
  className,
  ...props
}: React.ComponentProps<"div"> & { variant: keyof typeof variants }) {
  const { icon: Icon, className: tone } = variants[variant];
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-md px-4 py-3 text-sm leading-relaxed",
        tone,
        className,
      )}
      {...props}
    >
      <Icon className="mt-0.5 size-[1.125rem] shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
