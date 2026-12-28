"use client";

import { CirclePlay, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { routes } from "@/config/navigation";
import { cn } from "@/lib/utils";

import { InstallGuide } from "./install-guide";
import { closeOffer, finishInstall, useInstallState } from "./use-install-state";

/** Only where a visit begins, so that it never covers a lesson or an exam. */
const PLACES: string[] = [routes.dashboard, routes.login, routes.register];

/** A small offer in the browser of a phone to put the app on the home screen, with a film. */
export function InstallOffer() {
  return (
    <Suspense>
      <Offer />
    </Suspense>
  );
}

function Offer() {
  const pathname = usePathname();
  const state = useInstallState();
  const [isOpen, setIsOpen] = useState(false);
  if (!state?.phone || state.isInstalled || !PLACES.includes(pathname)) return null;
  if (!state.isOffered && !isOpen) return null;

  return (
    <>
      {/* Room to scroll to what the offer would cover. At home the page already leaves enough. */}
      {pathname !== routes.dashboard && <div aria-hidden className="h-20" />}
      <aside
        aria-label="התקנת האפליקציה"
        className={cn(
          "fixed inset-x-3 z-30 mx-auto flex max-w-sm animate-in items-center gap-1 rounded-full bg-popover p-1.5 shadow-pop ring-1 ring-white/10 duration-500 fade-in-0 slide-in-from-bottom-6 in-data-[keyboard=open]:hidden",
          pathname === routes.dashboard
            ? "bottom-[calc(5.75rem+max(0.75rem,env(safe-area-inset-bottom)))] lg:bottom-6"
            : "bottom-[max(0.75rem,env(safe-area-inset-bottom))]",
        )}
      >
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full ps-2 text-start"
        >
          <CirclePlay className="size-8 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 leading-tight">
            <span className="block font-semibold">איך מורידים את האפליקציה?</span>
            <span className="block text-sm text-muted-foreground">סרטון קצר, פחות מדקה</span>
          </span>
        </button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="סגירה"
          className="shrink-0 rounded-full text-muted-foreground"
          onClick={closeOffer}
        >
          <X aria-hidden />
        </Button>
      </aside>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent side="bottom" className="mx-auto max-w-lg">
          <DialogTitle>האפליקציה במסך הבית</DialogTitle>
          <DialogDescription className="mb-4">לוחצים על הסרטון ועושים יחד איתו.</DialogDescription>
          <InstallGuide />
          <Button
            variant="secondary"
            className="mt-5 w-full"
            onClick={() => {
              finishInstall();
              setIsOpen(false);
            }}
          >
            כבר הוספתי, לא להציג שוב
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
