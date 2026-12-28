"use client";

import { useEffect } from "react";

import { appVersion } from "@/config/version";

/** A reload here would stop an exam, a round or a film. */
const busyPaths = ["/take", "/rounds/", "/oral-exam/"];

/** Fields the student wrote in. React keeps `defaultValue` equal to `value`, so that says nothing. */
const typedIn = new Set<HTMLInputElement | HTMLTextAreaElement>();
function remember({ target }: Event) {
  const isText =
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement && !["checkbox", "radio", "file"].includes(target.type));
  if (!isText) return;
  typedIn.forEach((field) => !field.isConnected && typedIn.delete(field));
  typedIn.add(target);
}

function isBusy() {
  return (
    busyPaths.some((path) => window.location.pathname.includes(path)) ||
    document.querySelector("[role=dialog]") !== null ||
    [...typedIn].some((field) => field.isConnected && field.value !== "")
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
    document.addEventListener("input", remember);
    return () => {
      document.removeEventListener("visibilitychange", check);
      document.removeEventListener("input", remember);
    };
  }, []);
}
