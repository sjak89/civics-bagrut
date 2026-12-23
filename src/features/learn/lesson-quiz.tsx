"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { callApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import type { LessonQuizQuestion } from "@/types/domain";

/** The check at the end of a lesson. The server grades it and keeps the best score. */
export function LessonQuiz({
  lessonId,
  questions,
  bestScore,
}: {
  lessonId: string;
  questions: LessonQuizQuestion[];
  bestScore: number | null;
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [best, setBest] = useState(bestScore);
  const [error, setError] = useState<string | null>(null);
  const correct = questions.filter((item, index) => answers[index] === item.correctIndex).length;
  const complete = answers.every((answer) => answer !== null);

  async function save() {
    setChecked(true);
    setSaving(true);
    setError(null);
    const result = await callApi<{ score: number }>(
      `/api/lessons/${encodeURIComponent(lessonId)}/check`,
      { body: { answers } },
    );
    setSaving(false);
    if (result.ok) setBest((current) => Math.max(current ?? 0, result.data.score));
    else setError(result.message);
  }

  return (
    <div className="space-y-6">
      {best !== null && !checked && (
        <p className="text-sm text-muted-foreground">התוצאה הטובה ביותר שלך: {best}</p>
      )}
      <ol className="space-y-7">
        {questions.map((item, index) => (
          <li key={index}>
            <fieldset disabled={checked}>
              <legend className="leading-relaxed font-medium">
                {index + 1}. {item.question}
              </legend>
              <div className="mt-3 space-y-2">
                {item.options.map((option, value) => {
                  const chosen = answers[index] === value;
                  const right = checked && value === item.correctIndex;
                  const wrong = checked && chosen && !right;
                  return (
                    <label
                      key={value}
                      className={cn(
                        "flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-4 py-2.5 leading-relaxed transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ring",
                        !checked && "hover:bg-accent",
                        chosen && !checked && "border-primary bg-primary-soft",
                        right && "border-success bg-success-soft",
                        wrong && "border-destructive bg-destructive-soft",
                      )}
                    >
                      <input
                        type="radio"
                        name={`check-${index}`}
                        checked={chosen}
                        onChange={() =>
                          setAnswers((current) =>
                            current.map((answer, place) => (place === index ? value : answer)),
                          )
                        }
                        className="size-4 shrink-0 accent-primary"
                      />
                      <span className="min-w-0 flex-1">{option}</span>
                      {right && (
                        <CircleCheck
                          className="size-5 shrink-0 text-success"
                          aria-label="התשובה הנכונה"
                        />
                      )}
                      {wrong && (
                        <CircleX
                          className="size-5 shrink-0 text-destructive"
                          aria-label="התשובה שלך, לא נכונה"
                        />
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {checked && (
              <p className="mt-2.5 leading-relaxed text-muted-foreground">{item.explanation}</p>
            )}
          </li>
        ))}
      </ol>

      {checked ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-secondary p-4">
          <p role="status" className="font-semibold">
            {correct} מתוך {questions.length} תשובות נכונות
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setAnswers(questions.map(() => null));
              setChecked(false);
              setError(null);
            }}
          >
            ניסיון נוסף
          </Button>
        </div>
      ) : (
        <Button onClick={save} disabled={!complete}>
          בדיקת התשובות
        </Button>
      )}
      {error && (
        <Notice variant="error" role="alert">
          התוצאה לא נשמרה. {error}{" "}
          <button type="button" onClick={save} disabled={saving} className="min-h-10 underline">
            שמירה מחדש
          </button>
        </Notice>
      )}
    </div>
  );
}
