"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { CloseButton } from "@/components/ui/close-button";
import { cn } from "@/lib/utils";

const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;
const PopoverClose = PopoverPrimitive.Close;

/** `hasClose={false}` is for a short menu, which closes when anything is pressed. */
function PopoverContent({
  className,
  children,
  hasClose = true,
  align = "end",
  sideOffset = 8,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content> & { hasClose?: boolean }) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={16}
        className={cn(
          "relative z-50 w-80 max-w-[calc(100vw-2rem)] origin-(--radix-popover-content-transform-origin) rounded-2xl text-popover-foreground glass-panel duration-250 ease-out-soft outline-none data-[state=closed]:animate-out data-[state=closed]:duration-150 data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-85",
          className,
        )}
        {...props}
      >
        {children}
        {hasClose && (
          <PopoverPrimitive.Close asChild>
            <CloseButton className="absolute end-1.5 top-1.5" />
          </PopoverPrimitive.Close>
        )}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverTrigger, PopoverClose, PopoverContent };
