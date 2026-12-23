"use client";

import { Eye, EyeOff } from "lucide-react";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function Field({
  label,
  hint,
  className,
  type,
  ...props
}: React.ComponentProps<"input"> & { label: string; hint?: string; name: string }) {
  const id = React.useId();
  const [visible, setVisible] = React.useState(false);
  const isPassword = type === "password";
  // Addresses and passwords are typed left to right, also on a Hebrew page.
  const latin = isPassword || type === "email";

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-[0.9375rem] font-medium">
        {label}
      </label>
      <div className="relative" dir={latin ? "ltr" : undefined}>
        <Input
          id={id}
          type={isPassword && visible ? "text" : type}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={cn(isPassword && "pe-13", className)}
          required
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            aria-pressed={visible}
            aria-label={visible ? "הסתרת הסיסמה" : "הצגת הסיסמה"}
            className="absolute inset-y-0.5 end-0.5 grid w-11 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
          >
            {visible ? (
              <EyeOff className="size-5" aria-hidden />
            ) : (
              <Eye className="size-5" aria-hidden />
            )}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
