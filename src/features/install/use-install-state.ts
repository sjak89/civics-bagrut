"use client";

import { useSyncExternalStore } from "react";

export type Phone = "iphone" | "android";

export interface InstallState {
  /** The app runs from the home screen now. */
  isInstalled: boolean;
  /** Null on a computer. */
  phone: Phone | null;
  /** Opened inside another app, such as Instagram. Nothing can be added to the home screen there. */
  isInsideApp: boolean;
  /** The small offer may be shown: not installed as far as this browser knows, and not closed lately. */
  isOffered: boolean;
  /** Chrome on Android can install by itself, with one press. */
  canInstallNow: boolean;
}

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** "done", or the times at which the offer was closed. */
const STORAGE_KEY = "install-offer";
const DONE = "done";
/** After it was closed the offer comes back once, a few days later. */
const REST_MS = 3 * 24 * 60 * 60_000;
const MAX_CLOSED = 2;

const listeners = new Set<() => void>();
let prompt: InstallPrompt | null = null;
let state: InstallState | null = null;
/** Used when storage is blocked, as in some private windows. */
let memory: string | null = null;

function load() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? memory;
  } catch {
    return memory;
  }
}

function save(value: string) {
  memory = value;
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // It is remembered until the page closes.
  }
  refresh();
}

/** Whether what is stored lets the offer appear at this moment. */
export function mayOffer(stored: string | null, now: number) {
  if (stored === null) return true;
  if (stored === DONE) return false;
  const closed = stored.split(",").map(Number);
  return closed.length < MAX_CLOSED && now - closed[closed.length - 1] > REST_MS;
}

/** Which phone this is, by what the browser says about itself. */
export function readPhone(userAgent: string, touchPoints: number): Phone | null {
  if (/Android/.test(userAgent)) return "android";
  // An iPad calls itself a Mac, but a Mac has no touch screen.
  const isApple =
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && touchPoints > 1);
  return isApple ? "iphone" : null;
}

export const isInsideApp = (userAgent: string) =>
  /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|Snapchat|; wv\)/.test(userAgent);

function read(): InstallState {
  const isInstalled =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  return {
    isInstalled,
    phone: readPhone(navigator.userAgent, navigator.maxTouchPoints),
    isInsideApp: isInsideApp(navigator.userAgent),
    isOffered: !isInstalled && mayOffer(load(), Date.now()),
    canInstallNow: prompt !== null,
  };
}

function refresh() {
  state = read();
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  // On Android the installed app and Chrome share this storage, so Chrome then knows about the app.
  if (read().isInstalled) finishInstall();
  // Chrome says once that the app can be installed, maybe before anything is on the screen.
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    prompt = event as InstallPrompt;
    refresh();
  });
  window.addEventListener("appinstalled", () => {
    prompt = null;
    finishInstall();
  });
}

/** The app is on the home screen, so this browser does not offer it again. */
export function finishInstall() {
  save(DONE);
}

export function closeOffer() {
  const stored = load();
  if (stored === DONE) return;
  save([...(stored?.split(",") ?? []), Date.now()].join(","));
}

/** Opens the question of Chrome itself. It can be asked once, and then Chrome has to offer again. */
export async function installNow() {
  const asked = prompt;
  prompt = null;
  if (asked && (await asked.prompt()).outcome === "accepted") finishInstall();
  else refresh();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What is known about the app on this device. Null on the server. */
export function useInstallState(): InstallState | null {
  return useSyncExternalStore(
    subscribe,
    () => (state ??= read()),
    () => null,
  );
}
