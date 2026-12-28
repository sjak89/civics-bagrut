"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { useState } from "react";

import {
  CheckButton,
  NextButton,
  Prompt,
  Verdict,
  type QuestionProps,
} from "@/features/practice/question-card";
import { cn } from "@/lib/utils";

const letters = ["א", "ב", "ג", "ד", "ה", "ו"];

export function MultipleChoice({
  step: { question, answer, result },
  isSaving,
  error,
  isLast,
  onAnswer,
  onNext,
}: QuestionProps) {
  const [choice, setChoice] = useState<number | null>(null);
  if (question.type !== "multiple-choice") return null;
  const selected = answer?.type === "multiple-choice" ? answer.selectedIndex : choice;
  const solution = result?.solution.type === "multiple-choice" ? result.solution : null;

  return (
    <div>
      <Prompt passage={question.passage}>{question.prompt}</Prompt>
      <ul className="mt-6 space-y-3">
        {question.options.map((option, index) => {
          const isSelected = selected === index;
          const showCorrect = solution?.correctIndex === index;
          const showWrong = solution !== null && isSelected && !showCorrect;
          return (
            <li key={option}>
              <button
                type="button"
                disabled={solution !== null || isSaving}
                aria-pressed={isSelected}
                onClick={() => setChoice(index)}
                className={cn(
                  "flex min-h-14 w-full items-center gap-3.5 rounded-lg border px-4 py-3 text-start leading-snug transition-colors duration-200",
                  !solution && !isSelected && "hover:border-primary/40 hover:bg-accent",
                  !solution && isSelected && "border-primary bg-primary-soft",
                  showCorrect && "border-success bg-success-soft",
                  showWrong && "border-destructive bg-destructive-soft",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-sm bg-secondary text-sm font-semibold transition-colors",
                    isSelected && !solution && "bg-primary text-primary-foreground",
                    showCorrect && "bg-success text-primary-foreground",
                    showWrong && "bg-destructive text-primary-foreground",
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
        {solution && result && (
          <Verdict
            isCorrect={result.isCorrect === true}
            title={result.isCorrect ? "תשובה נכונה" : "לא בדיוק"}
            sources={result.sources}
          >
            <p className="mt-1 leading-relaxed">{solution.explanation}</p>
          </Verdict>
        )}
      </div>
      {solution ? (
        <NextButton isLast={isLast} onNext={onNext} />
      ) : (
        <CheckButton
          isSaving={isSaving}
          disabled={choice === null}
          error={error}
          onClick={() => onAnswer({ type: "multiple-choice", selectedIndex: choice! })}
        >
          בדיקת התשובה
        </CheckButton>
      )}
    </div>
  );
}
