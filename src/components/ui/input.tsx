import * as React from "react";

import { cn } from "@/lib/utils";

/** 16px text keeps iOS Safari from zooming when a field gets focus. */
const fieldStyles =
  "w-full rounded-md border border-input bg-card px-4 text-base text-foreground transition-[border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/15 focus-visible:outline-none disabled:opacity-50";

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn(fieldStyles, "h-12", className)} {...props} />;
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(fieldStyles, "min-h-36 resize-y py-3 leading-relaxed", className)}
      {...props}
    />
  );
}

export { Input, Textarea };
