"use client";

import { useSyncExternalStore } from "react";

export type InstallState = "installed" | "iphone" | "other";

const never = () => () => {};

function read(): InstallState {
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  if (isStandalone) return "installed";
  // An iPad calls itself a Mac, but a Mac has no touch screen.
  const isApplePhone =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return isApplePhone ? "iphone" : "other";
}

/** Whether the app already runs from the home screen. Null on the server. */
export function useInstallState(): InstallState | null {
  return useSyncExternalStore(never, read, () => null);
}
