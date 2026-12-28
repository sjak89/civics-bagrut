"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef } from "react";

import { onLateSave, takeSaves } from "@/lib/api/saves";

/** After this long in the background, other devices may have changed something. */
const AWAY_MS = 5 * 60_000;
/** The page moves in first, and its new numbers follow. */
const SETTLE_MS = 350;
const ASK_MS = 8000;

/**
 * Pages open at once from what the browser keeps. This loads them again in the background when
 * they may be old: on the way out of a page that saved something, and on the return to the app.
 */
export function KeepFresh() {
  const router = useRouter();
  const pathname = usePathname();
  const load = useEffectEvent(() => router.refresh());
  const waiting = useRef(false);

  /**
   * Without a connection Next.js would leave the page and load it whole, and what the student
   * was writing there would be gone. So the server is asked first, and otherwise this waits.
   */
  const refresh = useEffectEvent(async () => {
    waiting.current = false;
    try {
      const signal = AbortSignal.timeout(ASK_MS);
      await fetch("/api/version", { cache: "no-store", signal });
      load();
    } catch {
      waiting.current = true;
    }
  });

  useEffect(() => {
    const retry = () => void (waiting.current && refresh());
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => (takeSaves() || waiting.current) && refresh(), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => onLateSave(() => takeSaves() && refresh()), []);

  useEffect(() => {
    let left = Date.now();
    const change = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else if (Date.now() - left > AWAY_MS) void refresh();
    };
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);

  return null;
}
