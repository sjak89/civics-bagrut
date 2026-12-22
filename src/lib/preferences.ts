"use client";

import { useSyncExternalStore } from "react";

/**
 * Settings that work today without a backend. They are saved in this browser
 * only; when accounts arrive, sync this object with the user's profile row.
 */
export interface Preferences {
  displayName: string;
  /** yyyy-mm-dd, or "" when not set. */
  examDate: string;
  dailyGoalMinutes: number;
  textSize: "normal" | "large";
  reduceMotion: boolean;
}

export const defaultPreferences: Preferences = {
  displayName: "",
  examDate: "",
  dailyGoalMinutes: 30,
  textSize: "normal",
  reduceMotion: false,
};

const STORAGE_KEY = "civics-bagrut:preferences";
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedValue: Preferences = defaultPreferences;

function read(): Preferences {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cachedValue; // Storage is blocked; keep the in-memory value.
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedValue = raw ? { ...defaultPreferences, ...JSON.parse(raw) } : defaultPreferences;
    } catch {
      cachedValue = defaultPreferences;
    }
  }
  return cachedValue;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function updatePreferences(patch: Partial<Preferences>) {
  const next = { ...read(), ...patch };
  cachedValue = next;
  try {
    cachedRaw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, cachedRaw);
  } catch {
    // Storage is blocked; the change lasts until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}

export function usePreferences() {
  return useSyncExternalStore(subscribe, read, () => defaultPreferences);
}
