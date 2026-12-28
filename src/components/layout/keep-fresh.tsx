"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";

import { onLateSave, takeSaves } from "@/lib/api/saves";

/** After this long in the background, other devices may have changed something. */
const AWAY_MS = 5 * 60_000;
/** The page moves in first, and its new numbers follow. */
const SETTLE_MS = 350;

/**
 * Pages open at once from what the browser keeps. This loads them again in the background when
 * they may be old: on the way out of a page that saved something, and on the return to the app.
 */
export function KeepFresh() {
  const router = useRouter();
  const pathname = usePathname();
  const refresh = useEffectEvent(() => router.refresh());

  useEffect(() => {
    const timer = window.setTimeout(() => takeSaves() && refresh(), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => onLateSave(() => takeSaves() && refresh()), []);

  useEffect(() => {
    let left = Date.now();
    const change = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else if (Date.now() - left > AWAY_MS) refresh();
    };
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);

  return null;
}
