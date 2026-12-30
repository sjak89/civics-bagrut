/** Hebrew formatting helpers. All user-facing numbers and dates go through here. */

const dateFormatter = new Intl.DateTimeFormat("he-IL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jerusalem",
});

export function formatDate(iso: string) {
  return dateFormatter.format(new Date(iso));
}

export function formatPercent(value: number) {
  return `${Math.round(value)}%`;
}

/** 95 -> "שעה ו־35 דקות" */
export function formatDuration(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hoursText =
    hours === 0 ? "" : hours === 1 ? "שעה" : hours === 2 ? "שעתיים" : `${hours} שעות`;
  const minutesText = minutes === 0 ? "" : minutes === 1 ? "דקה" : `${minutes} דקות`;
  if (!hoursText) return minutesText || "0 דקות";
  if (!minutesText) return hoursText;
  return minutes === 1 ? `${hoursText} ודקה` : `${hoursText} ו־${minutesText}`;
}

/** Compact form for stat tiles: 230 -> "3:50 שעות", 45 -> "45 דקות" */
export function formatDurationShort(totalMinutes: number) {
  if (totalMinutes < 60) return formatDuration(totalMinutes);
  return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, "0")} שעות`;
}

/** 3725 -> "1:02:05", 65 -> "01:05" */
export function formatClock(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
  const seconds = String(safe % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} ק״ב`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} מ״ב`;
}

/** Ends a sentence whose last words come from the material, and may already be a question. */
export function endSentence(text: string) {
  const whole = text.trim();
  return /[.?!…]$/.test(whole) ? whole : `${whole}.`;
}

/** Hebrew count agreement: countLabel(1, "שיעור אחד", "שיעורים") */
export function countLabel(count: number, one: string, many: string) {
  return count === 1 ? one : `${count} ${many}`;
}

const dayFormatter = new Intl.DateTimeFormat("he-IL", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-22" -> "יום שלישי, 22 בדצמבר 2026" */
export function formatDayTitle(date: string) {
  return dayFormatter.format(new Date(`${date}T00:00:00Z`));
}

const timeFormatter = new Intl.DateTimeFormat("he-IL", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jerusalem",
});

export function formatTime(iso: string) {
  return timeFormatter.format(new Date(iso));
}
