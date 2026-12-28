"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { useSheetPull } from "@/components/ui/use-sheet-pull";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

/** `side="bottom"` renders the same dialog as a mobile sheet, which a finger can pull down to close. */
function DialogContent({
  className,
  children,
  side = "center",
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { side?: "center" | "bottom" }) {
  const isSheet = side === "bottom";
  const { sheet, shade, close, handlers } = useSheetPull(isSheet);
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        ref={shade}
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
      />
      <DialogPrimitive.Content
        ref={sheet}
        {...handlers}
        className={cn(
          "fixed z-50 glass-panel transition-none duration-300 ease-out-soft outline-none data-[state=closed]:animate-out data-[state=open]:animate-in",
          side === "center" &&
            "top-1/2 left-1/2 max-h-[85dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-6 data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-97 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-97",
          side === "bottom" &&
            "inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto overscroll-contain rounded-t-2xl p-5 pt-8 pb-[calc(1.25rem+env(safe-area-inset-bottom))] data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
          className,
        )}
        {...props}
      >
        {isSheet && (
          <span
            aria-hidden
            className="absolute inset-x-0 top-0 grid h-16 touch-none justify-center pt-2.5"
          >
            <span className="h-1.25 w-10 rounded-full bg-white/30" />
          </span>
        )}
        {children}
        <DialogPrimitive.Close
          ref={close}
          aria-label="סגירה"
          className="absolute end-3 top-3 z-1 grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <X className="size-5" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title className={cn("pe-12 text-xl font-semibold", className)} {...props} />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn("mt-2 leading-relaxed text-muted-foreground", className)}
      {...props}
    />
  );
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogTitle, DialogDescription };
