import type { StudyDay } from "@/types/domain";

/*
 * Calendar maths for the statistics. Days are "yyyy-mm-dd" strings in Israel time, and
 * weeks run from Sunday to Saturday.
 */

const DAY_MS = 86_400_000;
const isoFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jerusalem",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const weekdays = [
  ["א׳", "יום ראשון"],
  ["ב׳", "יום שני"],
  ["ג׳", "יום שלישי"],
  ["ד׳", "יום רביעי"],
  ["ה׳", "יום חמישי"],
  ["ו׳", "יום שישי"],
  ["ש׳", "שבת"],
];

export interface DayRecord {
  date: string;
  seconds: number;
  /** Answers given plus lessons completed. */
  actions: number;
}

export function israelDate(now = new Date()) {
  return isoFormatter.format(now);
}

export function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export function weekStart(date: string) {
  return addDays(date, -new Date(date).getUTCDay());
}

/** "2026-12-13" -> "13.12" */
export function shortDate(date: string) {
  const [, month, day] = date.split("-");
  return `${Number(day)}.${Number(month)}`;
}

function minutesOn(records: DayRecord[]) {
  const minutes = new Map(records.map((day) => [day.date, Math.round(day.seconds / 60)]));
  return (date: string) => minutes.get(date) ?? 0;
}

export function currentWeek(records: DayRecord[], today: string): StudyDay[] {
  const start = weekStart(today);
  const minutes = minutesOn(records);
  return weekdays.map(([label, fullLabel], index) => ({
    label,
    fullLabel,
    minutes: minutes(addDays(start, index)),
  }));
}

/** Minutes per day for the last `weeks` weeks, oldest first. */
export function activityGrid(records: DayRecord[], today: string, weeks = 5) {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  const minutes = minutesOn(records);
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => minutes(addDays(first, week * 7 + day))),
  );
}

/** Minutes per week for the last `weeks` weeks, oldest first. */
export function weeklyMinutes(records: DayRecord[], today: string, weeks = 8): StudyDay[] {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, index) => {
    const start = addDays(first, index * 7);
    const end = addDays(start, 7);
    const seconds = records
      .filter((day) => day.date >= start && day.date < end)
      .reduce((sum, day) => sum + day.seconds, 0);
    return {
      label: shortDate(start),
      fullLabel: `השבוע של ${shortDate(start)}`,
      minutes: Math.round(seconds / 60),
    };
  });
}

/** Study days in a row. Today counts once something was done; until then it is not a break. */
export function streakDays(records: DayRecord[], today: string) {
  const active = new Set(
    records.filter((day) => day.seconds >= 60 || day.actions > 0).map((day) => day.date),
  );
  let date = active.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (active.has(date)) {
    streak += 1;
    date = addDays(date, -1);
  }
  return streak;
}
