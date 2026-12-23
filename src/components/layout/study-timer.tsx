"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { isActivePath, routes } from "@/config/navigation";
import { callApi } from "@/lib/api/client";

const BEAT_SECONDS = 30;
const IDLE_MS = 2 * 60_000;
const studyPages = [routes.learn, routes.practice, routes.tutor, routes.oralExam, routes.simulator];
const activityEvents = ["pointerdown", "pointermove", "keydown", "scroll"] as const;

/** Reports study time while a study page is open, visible and in use. */
export function StudyTimer() {
  const pathname = usePathname();
  const studying = studyPages.some((page) => isActivePath(pathname, page));

  useEffect(() => {
    if (!studying) return;
    let lastActivity = Date.now();
    const touch = () => {
      lastActivity = Date.now();
    };
    activityEvents.forEach((name) => window.addEventListener(name, touch, { passive: true }));
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() - lastActivity > IDLE_MS) return;
      // A lost heartbeat costs half a minute of study time, so failures are not shown.
      void callApi("/api/study-time", { body: { seconds: BEAT_SECONDS } });
    }, BEAT_SECONDS * 1000);
    return () => {
      window.clearInterval(timer);
      activityEvents.forEach((name) => window.removeEventListener(name, touch));
    };
  }, [studying]);

  return null;
}
