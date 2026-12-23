import "server-only";

import { ApiError } from "@/lib/api/route";

const DAY_MS = 86_400_000;
const used = new Map<string, number[]>();

/**
 * Keeps one student from using up the shared free quota. It is counted in the memory of one
 * server, so it is a brake and not an exact number.
 */
export function countToday(what: string, userId: string, limit: number) {
  const key = `${what} ${userId}`;
  const since = Date.now() - DAY_MS;
  const times = (used.get(key) ?? []).filter((time) => time > since);
  if (times.length >= limit) {
    throw new ApiError(429, "daily_limit", "הגעת למכסה היומית. אפשר להמשיך מחר.");
  }
  used.set(key, [...times, Date.now()]);
}
