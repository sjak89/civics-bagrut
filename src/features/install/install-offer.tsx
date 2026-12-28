"use client";

import { CirclePlay } from "lucide-react";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { CloseButton } from "@/components/ui/close-button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { routes } from "@/config/navigation";
import { cn } from "@/lib/utils";

import { InstallGuide } from "./install-guide";
import { closeOffer, finishInstall, useInstallState } from "./use-install-state";

/** Where it floats. At home it is a part of the page, so that it covers nothing there. */
const PLACES: string[] = [routes.login, routes.register];

/** A small offer in the browser of a phone to put the app on the home screen, with a film. */
export function InstallOffer() {
  return (
    <Suspense>
      <FloatingOffer />
    </Suspense>
  );
}

function FloatingOffer() {
  return PLACES.includes(usePathname()) ? <Offer floats /> : null;
}

/** The same offer as a row of the home page. */
export function InstallRow() {
  return <Offer floats={false} />;
}

function Offer({ floats }: { floats: boolean }) {
  const state = useInstallState();
  const [isOpen, setIsOpen] = useState(false);
  if (!state?.phone || state.isInstalled) return null;
  if (!state.isOffered && !isOpen) return null;

  return (
    <>
      {/* Room to scroll to what the offer would cover. */}
      {floats && <div aria-hidden className="h-20" />}
      <aside
        aria-label="התקנת האפליקציה"
        className={cn(
          "flex items-center gap-1 rounded-full p-1.5",
          floats
            ? "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-sm animate-in glass-panel duration-500 fade-in-0 slide-in-from-bottom-6 in-data-[keyboard=open]:hidden"
            : "bg-card/75 shadow-card",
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
        <CloseButton onClick={closeOffer} />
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
