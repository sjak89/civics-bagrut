import { useSyncExternalStore } from "react";

import { FEED_KEY } from "@/config/storage";

/** What this device remembers of the feed. It is a pastime, so it does not go to the server. */
export interface Library {
  /** How many times each video was watched to its end. */
  seen: Record<string, number>;
  liked: string[];
  /** The highest score of each game. */
  best: Record<string, number>;
  /** Goes on to the next video by itself. */
  goesOn: boolean;
  isMuted: boolean;
}

const empty: Library = { seen: {}, liked: [], best: {}, goesOn: false, isMuted: false };

let current: Library | null = null;
const listeners = new Set<() => void>();

function read(): Library {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FEED_KEY) ?? "{}");
    return { ...empty, ...(typeof saved === "object" ? saved : {}) };
  } catch {
    return empty;
  }
}

export function getLibrary() {
  return (current ??= read());
}

export function changeLibrary(change: (library: Library) => Partial<Library>) {
  current = { ...getLibrary(), ...change(getLibrary()) };
  try {
    localStorage.setItem(FEED_KEY, JSON.stringify(current));
  } catch {
    // Private browsing. It is remembered until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useLibrary() {
  return useSyncExternalStore(subscribe, getLibrary, () => empty);
}

export function toggleLiked(id: string, liked?: boolean) {
  changeLibrary((library) => {
    const without = library.liked.filter((item) => item !== id);
    const isLiked = liked ?? without.length === library.liked.length;
    return { liked: isLiked ? [id, ...without] : without };
  });
}

/** Returns whether this is a new record. */
export function keepScore(game: string, score: number) {
  const before = getLibrary().best[game] ?? 0;
  if (score <= before) return false;
  changeLibrary((library) => ({ best: { ...library.best, [game]: score } }));
  return true;
}
