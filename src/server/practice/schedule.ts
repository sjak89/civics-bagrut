import { addDays, israelDate } from "@/lib/study-days";
import type { CardRating } from "@/types/domain";

/** What is known about a card from its earlier reviews. */
export interface CardState {
  streak: number;
  reviews: number;
  lapses: number;
  ease: number;
  intervalDays: number;
  dueAt: Date;
}

const DAY_MS = 86_400_000;
const START_EASE = 2.5;
const MIN_EASE = 1.3;
const MAX_EASE = 3;
/** The first two intervals, in days. Later ones grow by the ease of the card. */
const FIRST_INTERVALS = [2, 5];
const MAX_INTERVAL = 60;
/** A card that was not known comes back in the same sitting. */
const AGAIN_MS = 10 * 60_000;

/**
 * When a card comes back, in the manner of SM-2:
 * - known: after 2 days, then 5, and then the interval grows each time
 * - almost: tomorrow, or after half of the last interval
 * - unknown: after 10 minutes, and the card starts over
 * No card waits until after the exam. `examDate` is yyyy-mm-dd, or "" when it is not set.
 */
export function scheduleCard(
  before: CardState | null,
  rating: CardRating,
  now: Date,
  examDate = "",
): CardState {
  const ease = before?.ease ?? START_EASE;
  const reviews = (before?.reviews ?? 0) + 1;
  const lapses = before?.lapses ?? 0;
  if (rating === "unknown") {
    return {
      streak: 0,
      reviews,
      // A new card was never known, so nothing was forgotten.
      lapses: lapses + (before && before.streak > 0 ? 1 : 0),
      ease: Math.max(MIN_EASE, ease - 0.2),
      intervalDays: 0,
      dueAt: new Date(now.getTime() + AGAIN_MS),
    };
  }

  let { streak = 0, intervalDays = 0 } = before ?? {};
  let nextEase = ease;
  if (rating === "almost") {
    streak = 0;
    intervalDays = Math.max(1, Math.round(intervalDays / 2));
    nextEase = Math.max(MIN_EASE, ease - 0.1);
  } else if (before && before.streak > 0 && before.dueAt > now) {
    // Knowing a card shortly after the last time says little, so the interval does not grow.
    intervalDays = Math.max(1, intervalDays);
  } else {
    intervalDays =
      streak < FIRST_INTERVALS.length
        ? Math.max(FIRST_INTERVALS[streak], intervalDays)
        : Math.round(intervalDays * ease);
    streak += 1;
    nextEase = Math.min(MAX_EASE, ease + 0.05);
  }
  intervalDays = Math.min(intervalDays, MAX_INTERVAL, daysBeforeExam(now, examDate));
  return {
    streak,
    reviews,
    lapses,
    ease: nextEase,
    intervalDays,
    dueAt: startOfDay(now, intervalDays),
  };
}

/** A card is due from the morning, whatever the hour at which it was reviewed. */
function startOfDay(now: Date, daysLater: number) {
  return new Date(`${addDays(israelDate(now), daysLater)}T00:00:00+02:00`);
}

/** The last useful day for a review is the day before the exam. */
function daysBeforeExam(now: Date, examDate: string) {
  if (!examDate) return Infinity;
  const days = Math.round((Date.parse(examDate) - Date.parse(israelDate(now))) / DAY_MS);
  return days > 0 ? Math.max(1, days - 1) : Infinity;
}

/** When a card comes back, in words. */
export function dueLabel({ intervalDays }: Pick<CardState, "intervalDays">) {
  if (intervalDays === 0) return "בעוד 10 דקות";
  if (intervalDays === 1) return "מחר";
  if (intervalDays === 2) return "בעוד יומיים";
  return `בעוד ${intervalDays} ימים`;
}
