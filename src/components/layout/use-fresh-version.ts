"use client";

import { useEffect } from "react";

import { appVersion } from "@/config/version";

/** A reload here would stop an exam, a round or a film. */
const busyPaths = ["/take", "/rounds/", "/oral-exam/"];

function isBusy() {
  return (
    busyPaths.some((path) => window.location.pathname.includes(path)) ||
    document.querySelector("[role=dialog]") !== null ||
    [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")].some(
      (field) => field.value !== field.defaultValue,
    )
  );
}

/**
 * An installed app stays in the memory of a phone for days, with the code it was opened with.
 * So each time the student returns to it, it asks for the current version and loads that one.
 */
export function useFreshVersion() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const check = async () => {
      if (document.visibilityState !== "visible" || isBusy()) return;
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok) return;
        const { version } = (await response.json()) as { version?: string };
        if (version && version !== appVersion && !isBusy()) window.location.reload();
      } catch {
        // Without a connection the open copy is the best there is.
      }
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
}
