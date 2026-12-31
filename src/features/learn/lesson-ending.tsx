"use client";

import { ArrowLeft, Check, ListChecks, Star } from "lucide-react";

import { Burst } from "@/components/shared/burst";
import Link from "@/components/shared/link";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/navigation";
import { CHECK_POINTS, FINISH_POINTS } from "@/lib/points";
import type { LessonDetails } from "@/types/domain";

import type { LessonResult } from "./use-lesson-result";

/** The end of the film of a lesson: it is finished, these are the points, and this comes next. */
export function LessonEnding({
  result,
  hasCheck,
  next,
  close,
  openCheck,
}: {
  result: LessonResult;
  hasCheck: boolean;
  next: LessonDetails["next"];
  close(): void;
  openCheck(): void;
}) {
  const { completed, checkScore, error, setCompleted } = result;
  if (!completed) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 font-medium">הסרטון נגמר, אבל הסיום לא נשמר. {error}</p>
        <Button variant="inverse" onClick={() => void setCompleted(true)}>
          שמירה מחדש
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sideways:flex-col sideways:items-start">
      <Burst />
      <div className="flex items-center gap-3.5">
        <span className="grid size-12 shrink-0 pop place-items-center rounded-full bg-success text-navy">
          <Check className="size-7" strokeWidth={3} aria-hidden />
        </span>
        <div role="status">
          <p className="text-2xl font-extrabold tracking-tight">סיימת את השיעור!</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-white/80">
            <Star className="size-4 pop fill-current text-star" aria-hidden />
            {FINISH_POINTS} נקודות על הסיום
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {hasCheck && checkScore === null && (
          <Button
            variant="inverse"
            size="lg"
            className="px-5"
            onClick={() => {
              close();
              // The page can scroll only after the film has left the screen.
              window.setTimeout(openCheck, 100);
            }}
          >
            <ListChecks aria-hidden />
            לעוד {CHECK_POINTS} נקודות: בדיקת הבנה
          </Button>
        )}
        {next && !(hasCheck && checkScore === null) && (
          <Button asChild variant="inverse" size="lg" className="max-w-full px-5">
            <Link href={routes.lesson(next.chapterId, next.lesson.id)} prefetch>
              לשיעור הבא
              <ArrowLeft aria-hidden />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
