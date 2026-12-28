"use client";

import { useSyncExternalStore } from "react";

/**
 * Points that were just earned and that the server does not count yet. The number at the top of
 * the page grows at once, and not only after the server sent the page again.
 */
let known: number | null = null;
let extra = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Less than zero takes back points of something that was not saved. */
export function addPoints(points: number) {
  if (points === 0) return;
  extra += points;
  listeners.forEach((listener) => listener());
}

/** The server counted again: what it added is not extra any more. */
export function countedPoints(points: number) {
  const added = known === null ? 0 : points - known;
  if (extra > 0) extra = Math.max(0, extra - Math.max(0, added));
  else if (extra < 0) extra = Math.min(0, extra - Math.min(0, added));
  known = points;
  listeners.forEach((listener) => listener());
}

export const shownPoints = (points: number) => (known === null ? points : known + extra);

/** The points to show, for the last number that the server sent. */
export function useShownPoints(points: number) {
  // Until `countedPoints` ran for a new number, the extra points still belong to the one before.
  return useSyncExternalStore(
    subscribe,
    () => shownPoints(points),
    () => points,
  );
}
