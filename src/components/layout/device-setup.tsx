"use client";

import { useEffect } from "react";

import { reloadOnAccountChange } from "@/lib/account-change";

import { useFreshVersion } from "./use-fresh-version";

/** The browser bars also change the height a little. A keyboard is much taller. */
const KEYBOARD_MIN = 120;

/** What the app sets up once on every device: the offline screen, new versions, and room for the keyboard. */
export function DeviceSetup() {
  useFreshVersion();
  useEffect(reloadOnAccountChange, []);

  useEffect(() => {
    // In development the worker would hide a stopped server behind the offline screen.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch((error) => {
      console.warn("The offline screen is not available", error);
    });
  }, []);

  // Only Chrome and Edge tell how much memory there is, and those run on the weaker devices.
  useEffect(() => {
    const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number };
    if (deviceMemory <= 4) document.documentElement.dataset.light = "";
  }, []);

  // An iPhone lays its keyboard over the page without telling the layout. The styles read this
  // to hide the bottom navigation, and to keep the tutor's message box in sight.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const measure = () => {
      const covered = Math.round(window.innerHeight - viewport.height * viewport.scale);
      const isOpen = covered > KEYBOARD_MIN;
      root.style.setProperty("--keyboard", `${isOpen ? covered : 0}px`);
      if (isOpen) root.dataset.keyboard = "open";
      else delete root.dataset.keyboard;
    };
    measure();
    viewport.addEventListener("resize", measure);
    return () => viewport.removeEventListener("resize", measure);
  }, []);

  return null;
}
