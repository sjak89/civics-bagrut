"use client";

import { useEffect, useSyncExternalStore } from "react";

import { REDUCE_MOTION_KEY } from "@/config/storage";
import { callApi } from "@/lib/api/client";
import type { Preferences } from "@/types/domain";

/**
 * The student's settings. The server sends them with the page; changes show at once
 * and are saved to the profile row a moment later.
 */
const defaults: Preferences = {
  displayName: "",
  examDate: "",
  dailyGoalMinutes: 30,
  textSize: "normal",
  reduceMotion: false,
};

export type SaveState =
  { status: "idle" | "saving" | "saved" } | { status: "error"; message: string };

const SAVE_DELAY_MS = 600;
const idle: SaveState = { status: "idle" };

let current: Preferences | null = null;
let saveState: SaveState = idle;
let pending: Partial<Preferences> = {};
let timer: number | undefined;
let sending = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

/** The next opening of the app plays before the profile is loaded, so the device remembers this. */
function rememberMotion({ reduceMotion }: Preferences) {
  try {
    if (reduceMotion) localStorage.setItem(REDUCE_MOTION_KEY, "1");
    else localStorage.removeItem(REDUCE_MOTION_KEY);
  } catch {
    // Without storage the opening plays, and stops when the profile arrives.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function flush() {
  window.clearTimeout(timer);
  if (sending || Object.keys(pending).length === 0) return;
  const patch = pending;
  pending = {};
  sending = true;
  const result = await callApi("/api/profile", { method: "PATCH", body: patch });
  sending = false;
  if (!result.ok) {
    pending = { ...patch, ...pending };
    saveState = { status: "error", message: result.message };
  } else if (Object.keys(pending).length > 0) {
    void flush();
    return;
  } else {
    saveState = { status: "saved" };
  }
  notify();
}

export function updatePreferences(patch: Partial<Preferences>) {
  current = { ...(current ?? defaults), ...patch };
  rememberMotion(current);
  pending = { ...pending, ...patch };
  saveState = { status: "saving" };
  window.clearTimeout(timer);
  timer = window.setTimeout(flush, SAVE_DELAY_MS);
  notify();
}

export function retrySavingPreferences() {
  saveState = { status: "saving" };
  notify();
  void flush();
}

if (typeof window !== "undefined") window.addEventListener("pagehide", () => void flush());

/**
 * Pass `initial` where the server already loaded the profile, so that the first paint
 * is correct. After that the copy in this tab leads.
 */
export function usePreferences(initial: Preferences = defaults) {
  useEffect(() => {
    if (current || initial === defaults) return;
    current = initial;
    rememberMotion(current);
    notify();
  }, [initial]);
  return useSyncExternalStore(
    subscribe,
    () => current ?? initial,
    () => initial,
  );
}

export function useSaveState() {
  return useSyncExternalStore(
    subscribe,
    () => saveState,
    () => idle,
  );
}
