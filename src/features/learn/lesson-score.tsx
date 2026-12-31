"use client";

import { ArrowLeft, Check, CirclePlay, ListChecks, LoaderCircle } from "lucide-react";
import * as React from "react";

import { ProgressRing } from "@/components/charts/progress-ring";
import { Burst } from "@/components/shared/burst";
import Link from "@/components/shared/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { CHECK_POINTS, checkPoints, FINISH_POINTS, lessonPoints } from "@/lib/points";
import { cn } from "@/lib/utils";
import type { LessonDetails } from "@/types/domain";

import type { LessonResult } from "./use-lesson-result";

/** Says whether the lesson is finished, how many points it gave and what is left to earn. */
export function LessonScore({
  result,
  hasCheck,
  next,
  openPart,
}: {
  result: LessonResult;
  hasCheck: boolean;
  next: LessonDetails["next"];
  openPart(id: string): void;
}) {
  const { completed, checkScore, isSaving, error, setCompleted } = result;
  const most = FINISH_POINTS + (hasCheck ? CHECK_POINTS : 0);
  // The end of a film has a celebration of its own.
  const [celebrates, setCelebrates] = React.useState(false);
  // The check of an earlier text can be gone, while its points stay.
  const points = Math.min(most, lessonPoints(result));
  return (
    <Card className="p-4 sm:p-6">
      {completed && celebrates && <Burst />}
      <section aria-labelledby="lesson-score">
        <div className="flex items-center gap-4 sm:gap-5">
          <ProgressRing
            value={(points / most) * 100}
            label="הנקודות בשיעור"
            size={76}
            stroke={7}
            indicatorClassName={completed ? "stroke-success" : "stroke-primary"}
          >
            <span className="text-xl font-bold tabular-nums">{points}</span>
          </ProgressRing>
          <div className="min-w-0 flex-1" role="status">
            <h2 id="lesson-score" className="text-lg leading-snug font-bold sm:text-xl">
              {completed ? "סיימת את השיעור!" : "עוד לא סיימת את השיעור"}
            </h2>
            <p className="mt-0.5 text-[0.9375rem] leading-snug text-muted-foreground">
              {completed || points > 0
                ? `צברת ${points} מתוך ${most} נקודות`
                : `אפשר לצבור כאן עד ${most} נקודות`}
            </p>
          </div>
        </div>

        <ul className="mt-3 grid grid-cols-1 gap-2 sm:mt-4 sm:grid-cols-2">
          <Goal
            icon={CirclePlay}
            onOpen={() => openPart("live-lesson")}
            title="לסיים את השיעור"
            points={completed ? FINISH_POINTS : 0}
            most={FINISH_POINTS}
            isDone={completed}
          />
          {hasCheck && (
            <Goal
              icon={ListChecks}
              onOpen={() => openPart("check")}
              title="בדיקת הבנה"
              points={checkPoints(checkScore)}
              most={CHECK_POINTS}
              isDone={checkScore !== null}
            />
          )}
        </ul>

        <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-4">
          {next && (
            <Button
              asChild
              variant={completed ? "default" : "secondary"}
              className="h-auto min-h-11 max-w-full py-2 text-start whitespace-normal"
            >
              <Link href={routes.lesson(next.chapterId, next.lesson.id)} prefetch>
                <span className="min-w-0 leading-snug">השיעור הבא: {next.lesson.title}</span>
                <ArrowLeft aria-hidden />
              </Link>
            </Button>
          )}
          <Button
            variant="ghost"
            className="px-3 text-muted-foreground"
            disabled={isSaving}
            onClick={() => {
              setCelebrates(!completed);
              void setCompleted(!completed);
            }}
          >
            {isSaving && <LoaderCircle className="animate-spin" aria-hidden />}
            {completed ? "ביטול הסיום" : "סימון כהושלם"}
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            הסיום לא נשמר. {error}
          </p>
        )}
      </section>
    </Card>
  );
}

function Goal({
  icon: Icon,
  onOpen,
  title,
  points,
  most,
  isDone,
}: {
  icon: typeof Check;
  onOpen(): void;
  title: string;
  points: number;
  most: number;
  isDone: boolean;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-13 w-full items-center gap-3 rounded-md bg-secondary/70 px-3.5 py-2 transition-colors hover:bg-secondary"
      >
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full",
            isDone ? "bg-success text-primary-foreground" : "bg-card text-primary",
          )}
        >
          {isDone ? (
            <Check className="size-4" strokeWidth={3} aria-label="בוצע" />
          ) : (
            <Icon className="size-4" aria-hidden />
          )}
        </span>
        <span className="flex-1 text-start text-[0.9375rem] font-medium">{title}</span>
        <span className="text-sm font-semibold text-muted-foreground tabular-nums">
          <bdi>
            {points}/{most}
          </bdi>
        </span>
      </button>
    </li>
  );
}
