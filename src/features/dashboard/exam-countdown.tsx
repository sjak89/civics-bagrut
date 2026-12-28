"use client";

import { CalendarDays } from "lucide-react";
import { useSyncExternalStore } from "react";

import Link from "@/components/shared/link";
import { routes } from "@/config/navigation";
import { formatDate } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import type { Preferences } from "@/types/domain";

const DAY = 24 * 60 * 60 * 1000;
const subscribeNever = () => () => {};

function todayUtc() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Counts down to the exam date that the student saved in settings. */
export function ExamCountdown({ initial }: { initial: Preferences }) {
  const { examDate } = usePreferences(initial);
  const today = useSyncExternalStore(subscribeNever, todayUtc, () => null);

  const days = examDate && today !== null ? Math.round((Date.parse(examDate) - today) / DAY) : null;
  let title = "מתי הבגרות שלך?";
  let detail = "הגדרת תאריך תציג כאן ספירה לאחור";
  if (days !== null && days >= 0) {
    title = days === 0 ? "הבגרות היום, בהצלחה!" : days === 1 ? "הבגרות מחר" : `${days} ימים לבגרות`;
    detail = formatDate(examDate);
  } else if (days !== null) {
    title = "תאריך הבגרות עבר";
    detail = "אפשר לעדכן אותו בהגדרות";
  }

  return (
    <Link
      href={routes.settings}
      className="flex items-center gap-2 rounded-full bg-card/80 px-3.5 py-2.5 shadow-card transition-[scale,background-color] duration-300 ease-spring hover:bg-accent active:scale-[0.97] lg:gap-3 lg:rounded-lg lg:py-3 lg:ps-3 lg:pe-5"
    >
      <span className="grid shrink-0 place-items-center text-primary lg:size-11 lg:rounded-md lg:bg-primary-soft">
        <CalendarDays className="size-5" aria-hidden />
      </span>
      <span>
        <span className="block text-[0.9375rem] leading-6 font-semibold lg:text-base lg:leading-snug">
          {title}
        </span>
        <span className="text-sm text-muted-foreground max-lg:sr-only">{detail}</span>
      </span>
    </Link>
  );
}
