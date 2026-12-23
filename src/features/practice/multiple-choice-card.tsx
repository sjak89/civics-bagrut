"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { PracticeAnswer } from "@/features/practice/answer-schema";
import { cn } from "@/lib/utils";
import type { MultipleChoiceQuestion } from "@/types/domain";

const letters = ["א", "ב", "ג", "ד", "ה", "ו"];

export function MultipleChoiceCard({
  question,
  onDone,
}: {
  question: MultipleChoiceQuestion;
  onDone: (success: boolean, answer: PracticeAnswer) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = selected === question.correctIndex;

  return (
    <div>
      <h2 className="text-xl leading-relaxed font-semibold">{question.prompt}</h2>
      <ul className="mt-6 space-y-3">
        {question.options.map((option, index) => {
          const isSelected = selected === index;
          const showCorrect = checked && index === question.correctIndex;
          const showWrong = checked && isSelected && !correct;
          return (
            <li key={option}>
              <button
                type="button"
                disabled={checked}
                aria-pressed={isSelected}
                onClick={() => setSelected(index)}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3.5 rounded-lg border px-4 py-3 text-start leading-snug transition-colors duration-200",
                  !checked && !isSelected && "hover:border-primary/40 hover:bg-accent",
                  !checked && isSelected && "border-primary bg-primary-soft",
                  showCorrect && "border-success bg-success-soft",
                  showWrong && "border-destructive bg-destructive-soft",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-sm bg-secondary text-sm font-semibold transition-colors",
                    isSelected && !checked && "bg-primary text-white",
                    showCorrect && "bg-success text-white",
                    showWrong && "bg-destructive text-white",
                  )}
                  aria-hidden
                >
                  {letters[index]}
                </span>
                <span className="flex-1">{option}</span>
                {showCorrect && (
                  <CircleCheck
                    className="size-5 shrink-0 text-success"
                    aria-label="התשובה הנכונה"
                  />
                )}
                {showWrong && (
                  <CircleX
                    className="size-5 shrink-0 text-destructive"
                    aria-label="התשובה שבחרת, לא נכונה"
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div aria-live="polite">
        {checked && (
          <div className="mt-5 animate-in rounded-lg bg-secondary p-4 duration-300 fade-in-0 slide-in-from-bottom-2">
            <p className={cn("font-semibold", correct ? "text-success" : "text-destructive")}>
              {correct ? "תשובה נכונה" : "לא בדיוק"}
            </p>
            <p className="mt-1 leading-relaxed">{question.explanation}</p>
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-end">
        {checked ? (
          <Button
            size="lg"
            className="w-full sm:w-auto"
            onClick={() =>
              onDone(correct, {
                type: "multiple-choice",
                questionId: question.id,
                selectedIndex: selected!,
              })
            }
          >
            המשך
          </Button>
        ) : (
          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={selected === null}
            onClick={() => setChecked(true)}
          >
            בדיקת התשובה
          </Button>
        )}
      </div>
    </div>
  );
}
