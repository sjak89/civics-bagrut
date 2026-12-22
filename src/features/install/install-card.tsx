"use client";

import { Smartphone, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { InstallSteps } from "./install-steps";
import { useInstallState } from "./use-install-state";

const DISMISSED = "install-card-dismissed";

/** Offers the home screen icon to a student who opened the site in the browser of an iPhone. */
export function InstallCard() {
  return useInstallState() === "iphone" ? <Offer /> : null;
}

function Offer() {
  const [isShown, setIsShown] = useState(() => {
    try {
      return localStorage.getItem(DISMISSED) === null;
    } catch {
      return true; // Storage is blocked in some private windows.
    }
  });
  if (!isShown) return null;

  function dismiss() {
    setIsShown(false);
    try {
      localStorage.setItem(DISMISSED, "1");
    } catch {
      // It will be offered again next time.
    }
  }

  return (
    <Card className="relative p-5 sm:p-6">
      <Button
        variant="ghost"
        size="icon"
        aria-label="סגירת ההסבר על התקנה"
        className="absolute end-2 top-2 text-muted-foreground"
        onClick={dismiss}
      >
        <X aria-hidden />
      </Button>
      <h2 className="flex items-center gap-2.5 pe-10 text-lg font-semibold">
        <Smartphone className="size-5 shrink-0 text-primary" aria-hidden />
        האפליקציה במסך הבית
      </h2>
      <p className="mt-1 mb-3 text-muted-foreground">היא נפתחת במסך מלא, כמו כל אפליקציה.</p>
      <InstallSteps />
    </Card>
  );
}
