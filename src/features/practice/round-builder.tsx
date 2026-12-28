"use client";

import { ChevronDown, LoaderCircle, Play } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { IconTile } from "@/components/shared/icon-tile";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { difficultyNames, practiceModes } from "@/features/practice/modes";
import { ROUND_SIZES } from "@/features/practice/schemas";
import { useStartRound } from "@/features/practice/use-start-round";
import { cn } from "@/lib/utils";
import type { Difficulty, PracticeMode, PracticeOverview } from "@/types/domain";

const ALL = "all";

/** Chooses the type, the topic, the difficulty and the length of a new round. */
export function RoundBuilder({
  chapters,
  initialMode,
  initialChapterId,
}: {
  chapters: PracticeOverview["chapters"];
  initialMode: PracticeMode;
  initialChapterId: string | null;
}) {
  const [mode, setMode] = useState(initialMode);
  const [chapterId, setChapterId] = useState(initialChapterId ?? ALL);
  const [lessonId, setLessonId] = useState(ALL);
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [count, setCount] = useState<number>(ROUND_SIZES[0]);
  const { start, isBusy, error } = useStartRound();
  const seconds = useSeconds(isBusy);
  const ids = { chapter: useId(), lesson: useId() };

  const lessons = chapters.find((chapter) => chapter.id === chapterId)?.lessons ?? [];
  const hasDifficulty = mode !== "flashcards";

  return (
    <Card>
      <CardContent className="space-y-6 sm:p-7">
        <fieldset>
          <legend className="mb-3 font-semibold">מה מתרגלים?</legend>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
            {practiceModes.map(({ mode: value, title, description, icon: Icon, hue }) => (
              <label
                key={value}
                className="relative flex cursor-pointer flex-col gap-2.5 rounded-lg border p-3.5 transition-colors hover:bg-accent has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:ring-3 has-focus-visible:ring-primary/25 sm:flex-row sm:items-center sm:p-4"
              >
                <input
                  type="radio"
                  name="mode"
                  value={value}
                  checked={mode === value}
                  onChange={() => setMode(value)}
                  className="sr-only"
                />
                <IconTile hue={hue}>
                  <Icon />
                </IconTile>
                <span>
                  <span className="block leading-snug font-semibold">{title}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                    {description}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <details className="group/more rounded-lg bg-secondary/60" open={initialChapterId !== null}>
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-2.5 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">פרק, רמה ואורך</span>
              <span className="block truncate text-sm text-muted-foreground">
                {[
                  lessons.find((lesson) => lesson.id === lessonId)?.title ??
                    chapters.find((chapter) => chapter.id === chapterId)?.title ??
                    "כל הפרקים",
                  hasDifficulty && (difficulty === null ? "מדורג" : difficultyNames[difficulty]),
                  `${count} ${mode === "flashcards" ? "כרטיסיות" : "שאלות"}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <ChevronDown
              aria-hidden
              className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 group-open/more:rotate-180"
            />
          </summary>
          <div className="space-y-5 px-4 pt-2 pb-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={ids.chapter} className="mb-2 block text-sm font-medium">
                  פרק
                </label>
                <Select
                  dir="rtl"
                  value={chapterId}
                  onValueChange={(value) => {
                    setChapterId(value);
                    setLessonId(ALL);
                  }}
                >
                  <SelectTrigger id={ids.chapter}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>כל הפרקים</SelectItem>
                    {chapters.map((chapter) => (
                      <SelectItem key={chapter.id} value={chapter.id}>
                        {chapter.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label htmlFor={ids.lesson} className="mb-2 block text-sm font-medium">
                  נושא
                </label>
                <Select
                  dir="rtl"
                  value={lessonId}
                  onValueChange={setLessonId}
                  disabled={lessons.length === 0}
                >
                  <SelectTrigger id={ids.lesson} className="disabled:opacity-50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>כל הנושאים</SelectItem>
                    {lessons.map((lesson) => (
                      <SelectItem key={lesson.id} value={lesson.id}>
                        {lesson.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Choice
                legend="רמת קושי"
                name="difficulty"
                value={difficulty}
                onChange={setDifficulty}
                disabled={!hasDifficulty}
                options={[
                  { value: null, label: "מדורג" },
                  ...([1, 2, 3] as const).map((value) => ({
                    value,
                    label: difficultyNames[value],
                  })),
                ]}
              />
              <Choice
                legend={mode === "flashcards" ? "מספר כרטיסיות" : "מספר שאלות"}
                name="count"
                value={count}
                onChange={setCount}
                options={ROUND_SIZES.map((value) => ({
                  value: value as number,
                  label: String(value),
                }))}
              />
            </div>
          </div>
        </details>

        {error && (
          <Notice variant="error" role="alert">
            {error}
          </Notice>
        )}
        <div className="flex flex-col gap-3 sm:flex-row-reverse sm:items-center">
          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={isBusy}
            onClick={() =>
              start("new", {
                mode,
                focus: "all",
                chapterId: chapterId === ALL ? undefined : chapterId,
                lessonId: lessonId === ALL ? undefined : lessonId,
                difficulty: hasDifficulty ? difficulty : null,
                count,
              })
            }
          >
            {isBusy ? (
              <LoaderCircle className="animate-spin" aria-hidden />
            ) : (
              <Play className="-scale-x-100" aria-hidden />
            )}
            {isBusy ? "מכינים את התרגול" : "התחלת התרגול"}
          </Button>
          <p role="status" className="flex-1 text-sm text-muted-foreground">
            {isBusy && seconds >= 2
              ? "ה־AI כותב שאלות חדשות מהחומרים שלך. זה יכול לקחת עד דקה."
              : ""}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function useSeconds(isRunning: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => {
      window.clearInterval(timer);
      setSeconds(0);
    };
  }, [isRunning]);
  return seconds;
}

function Choice<T extends string | number | null>({
  legend,
  name,
  value,
  onChange,
  options,
  disabled,
}: {
  legend: string;
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className={cn(disabled && "opacity-50")}>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex rounded-md bg-track p-1">
        {options.map((option) => (
          <label
            key={String(option.value)}
            className="relative flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-sm px-2 text-[0.9375rem] font-medium text-muted-foreground transition-colors has-checked:bg-card has-checked:text-foreground has-checked:shadow-card has-focus-visible:ring-3 has-focus-visible:ring-primary/25"
          >
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
