import "server-only";

import { IngestionError } from "@/server/ingestion/types";

/** A longer wait than this means that the quota of the day is used up, and not of the minute. */
const SHORT_WAIT_MS = 10 * 60_000;

const day = (at: number) =>
  new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });

/** Says that the shared free quota is used up, and when it will be there again. */
export function quotaError(retryAfterMs: number, cause?: unknown, now = Date.now()) {
  const at = now + retryAfterMs;
  const time = new Date(at).toLocaleTimeString("he-IL", {
    timeZone: "Asia/Jerusalem",
    hour: "2-digit",
    minute: "2-digit",
  });
  const message =
    retryAfterMs <= SHORT_WAIT_MS
      ? "כמה תלמידים משתמשים עכשיו ב־AI יחד. אפשר לנסות שוב בעוד דקה."
      : `המכסה היומית החינמית של ה־AI נגמרה לכל התלמידים. היא מתחדשת ${day(at) === day(now) ? "היום" : "מחר"} בשעה ${time}.`;
  return new IngestionError(message, "auto", { cause, reason: "quota", retryAfterMs });
}
