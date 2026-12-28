"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "radix-ui";

import { CloseButton } from "@/components/ui/close-button";
import { useSheetPull } from "@/components/ui/use-sheet-pull";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

/**
 * `side="bottom"` renders the same dialog as a mobile sheet, which a finger can pull down to close.
 * The X stays in its corner while the content scrolls. `canClose={false}` is for a dialog that
 * cannot be left, and then it has no X.
 */
function DialogContent({
  className,
  children,
  side = "center",
  canClose = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  side?: "center" | "bottom";
  canClose?: boolean;
}) {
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
          "fixed z-50 flex max-h-[85dvh] flex-col overflow-hidden glass-panel transition-none duration-300 ease-out-soft outline-none data-[state=closed]:animate-out data-[state=open]:animate-in",
          side === "center" &&
            "top-1/2 left-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-97 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-97",
          side === "bottom" &&
            "inset-x-0 bottom-0 rounded-t-2xl data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
          className,
        )}
        {...props}
      >
        <div
          data-scroller
          className={cn(
            "relative min-h-0 overflow-y-auto overscroll-contain",
            isSheet ? "p-5 pt-8 pb-[calc(1.25rem+env(safe-area-inset-bottom))]" : "p-6",
          )}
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
        </div>
        {canClose && (
          <DialogPrimitive.Close asChild>
            <CloseButton ref={close} className="absolute end-2.5 top-2.5 z-1" />
          </DialogPrimitive.Close>
        )}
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
