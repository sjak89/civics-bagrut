"use client";

import { ArrowLeft, CircleCheck, CircleX, LoaderCircle, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { callApi, SAVE_MS } from "@/lib/api/client";
import { CHECK_POINTS, checkPoints } from "@/lib/points";
import { showBelow } from "@/lib/show-below";
import { cn } from "@/lib/utils";
import type { LessonQuizQuestion } from "@/types/domain";

/** The check of a lesson, one question at a time. The server grades it and keeps the best score. */
export function LessonQuiz({
  lessonId,
  questions,
  bestScore,
  onSaved,
}: {
  lessonId: string;
  questions: LessonQuizQuestion[];
  bestScore: number | null;
  onSaved(score: number): void;
}) {
  const [answers, setAnswers] = useState<number[]>([]);
  /** The question on the screen. After the last one comes the result. */
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const question = questions[index];
  const chosen = answers.at(index) ?? null;
  const correct = questions.filter((item, place) => answers[place] === item.correctIndex).length;

  const after = useRef<HTMLDivElement>(null);
  const isAnswered = chosen !== null;
  useEffect(() => {
    if (isAnswered) showBelow(after.current);
  }, [isAnswered, index]);

  async function save() {
    setSaving(true);
    setError(null);
    const result = await callApi<{ score: number }>(
      `/api/lessons/${encodeURIComponent(lessonId)}/check`,
      { body: { answers }, timeoutMs: SAVE_MS },
    );
    setSaving(false);
    if (result.ok) onSaved(result.data.score);
    else setError(result.message);
  }
  function goOn() {
    setIndex(index + 1);
    if (index === questions.length - 1) void save();
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>{question ? `שאלה ${index + 1} מתוך ${questions.length}` : "סיימת את הבדיקה"}</span>
        <span>
          {bestScore === null
            ? `עד ${CHECK_POINTS} נקודות`
            : `התוצאה הטובה ביותר שלך: ${bestScore}`}
        </span>
      </div>
      <div aria-hidden className="mt-2.5 flex gap-1.5">
        {questions.map((item, place) => (
          <span
            key={place}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-300",
              answers[place] === undefined
                ? place === index
                  ? "bg-primary/35"
                  : "bg-track"
                : answers[place] === item.correctIndex
                  ? "bg-success"
                  : "bg-destructive",
            )}
          />
        ))}
      </div>

      {question ? (
        <div key={index} className="mt-5 animate-in duration-300 fade-in slide-in-from-left-4">
          <fieldset disabled={chosen !== null}>
            <legend className="text-lg leading-snug font-semibold">{question.question}</legend>
            <div className="mt-4 space-y-2.5">
              {question.options.map((option, value) => {
                const right = chosen !== null && value === question.correctIndex;
                const wrong = chosen === value && !right;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAnswers([...answers, value])}
                    className={cn(
                      "flex min-h-13 w-full items-center gap-3 rounded-lg bg-secondary/70 px-4 py-3 text-start leading-snug font-medium transition-[background-color,transform] duration-200",
                      chosen === null && "hover:bg-secondary active:scale-[0.985]",
                      chosen !== null && !right && !wrong && "opacity-55",
                      right && "bg-success-soft text-success",
                      wrong && "bg-destructive-soft text-destructive",
                    )}
                  >
                    <span className="min-w-0 flex-1">{option}</span>
                    {right && (
                      <CircleCheck className="size-5 shrink-0 pop" aria-label="התשובה הנכונה" />
                    )}
                    {wrong && (
                      <CircleX className="size-5 shrink-0" aria-label="התשובה שלך, לא נכונה" />
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div
            ref={after}
            className="scroll-mt-20 scroll-mb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:scroll-mb-8"
          >
            <div aria-live="polite">
              {chosen !== null && (
                <p className="mt-4 leading-relaxed">
                  <strong className="font-semibold">
                    {chosen === question.correctIndex ? "נכון! " : "לא בדיוק. "}
                  </strong>
                  <span className="text-muted-foreground">{question.explanation}</span>
                </p>
              )}
            </div>
            {chosen !== null && (
              <Button className="mt-4 w-full sm:w-auto" onClick={goOn}>
                {index === questions.length - 1 ? "לתוצאה" : "לשאלה הבאה"}
                <ArrowLeft aria-hidden />
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-6 animate-in text-center duration-300 zoom-in-95 fade-in">
          <p role="status">
            <span className="block text-2xl font-bold">
              {correct} מתוך {questions.length} תשובות נכונות
            </span>
            {!error && (
              <span className="mt-1 block text-muted-foreground">
                {saving
                  ? "שומרים את התוצאה"
                  : `${checkPoints(Math.round((100 * correct) / questions.length))} מתוך ${CHECK_POINTS} נקודות בניסיון הזה`}
              </span>
            )}
          </p>
          <Button
            variant="secondary"
            className="mt-4"
            disabled={saving}
            onClick={() => {
              setAnswers([]);
              setIndex(0);
              setError(null);
            }}
          >
            {saving ? (
              <LoaderCircle className="animate-spin" aria-hidden />
            ) : (
              <RotateCcw aria-hidden />
            )}
            ניסיון נוסף
          </Button>
          {error && (
            <Notice variant="error" role="alert" className="mt-4 text-start">
              התוצאה לא נשמרה. {error}{" "}
              <button type="button" onClick={save} disabled={saving} className="min-h-11 underline">
                שמירה מחדש
              </button>
            </Notice>
          )}
        </div>
      )}
    </div>
  );
}
