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

/**
 * The student picks a concept and then its definition. After each match the next open concept
 * is picked by itself, so on a phone it takes one tap for each pair.
 */
export function Matching({
  step: { question, answer, result },
  isSaving,
  error,
  isLast,
  onAnswer,
  onNext,
}: QuestionProps) {
  const [chosen, setChosen] = useState<(number | null)[]>(() =>
    question.type === "matching" ? question.terms.map(() => null) : [],
  );
  const [active, setActive] = useState(0);
  if (question.type !== "matching") return null;
  const { terms, definitions } = question;
  const solution = result?.solution.type === "matching" ? result.solution : null;
  const matches = answer?.type === "matching" ? answer.matches : chosen;
  const isComplete = chosen.every((place) => place !== null);
  const right = solution?.matches.filter((place, term) => matches[term] === place).length ?? 0;

  function assign(place: number) {
    const next = chosen.map((value) => (value === place ? null : value));
    // Tapping the definition of the picked concept again takes it back.
    if (chosen[active] !== place) next[active] = place;
    setChosen(next);
    const open = next.findIndex((value) => value === null);
    if (open !== -1 && next[active] !== null) setActive(open);
  }

  return (
    <div>
      <Prompt passage={question.passage}>{question.prompt}</Prompt>
      {!solution && (
        <p className="mt-1 text-muted-foreground">בוחרים מושג, ואז את ההגדרה שמתאימה לו.</p>
      )}
      <div
        role="group"
        aria-label="המושגים"
        className={cn(
          "-mx-1 mt-5 flex flex-wrap gap-2 bg-card px-1 py-2",
          // On a phone the concepts stay in sight above the long list of definitions.
          !solution && "sticky top-[calc(4rem+env(safe-area-inset-top))] z-10 lg:static",
        )}
      >
        {terms.map((term, index) => {
          const isActive = !solution && active === index;
          const isRight = solution?.matches[index] === matches[index];
          return (
            <button
              key={term}
              type="button"
              disabled={solution !== null || isSaving}
              aria-pressed={isActive}
              onClick={() => setActive(index)}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors sm:px-4 sm:text-[0.9375rem]",
                isActive && "border-primary bg-primary text-primary-foreground",
                !isActive && !solution && matches[index] !== null && "bg-secondary",
                solution && isRight && "border-success bg-success-soft text-success",
                solution && !isRight && "border-destructive bg-destructive-soft text-destructive",
              )}
            >
              {term}
              {solution &&
                (isRight ? (
                  <CircleCheck className="size-4" aria-label="נכון" />
                ) : (
                  <CircleX className="size-4" aria-label="לא נכון" />
                ))}
            </button>
          );
        })}
      </div>
      <ul className="mt-3 space-y-3">
        {definitions.map((definition, place) => {
          const picked = terms[matches.indexOf(place)];
          const correct = solution && terms[solution.matches.indexOf(place)];
          return (
            <li key={definition}>
              <button
                type="button"
                disabled={solution !== null || isSaving}
                onClick={() => assign(place)}
                className={cn(
                  "flex w-full flex-col items-start gap-2 rounded-lg border p-4 text-start leading-relaxed transition-colors",
                  !solution && "hover:border-primary/40 hover:bg-accent",
                  !solution && picked && "border-primary/50 bg-primary-soft",
                )}
              >
                {solution ? (
                  <span className="font-semibold text-success">{correct}</span>
                ) : (
                  <span
                    className={cn(
                      "text-sm font-semibold",
                      picked ? "text-primary" : "font-normal text-muted-foreground",
                    )}
                  >
                    {picked ?? "עוד לא נבחר מושג"}
                  </span>
                )}
                <span>{definition}</span>
                {solution && picked !== correct && (
                  <span className="text-sm text-destructive">בחרת: {picked}</span>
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
            title={result.isCorrect ? "הכול נכון" : `${right} מתוך ${terms.length} נכונות`}
            sources={result.sources}
          />
        )}
      </div>
      {solution ? (
        <NextButton isLast={isLast} onNext={onNext} />
      ) : (
        <CheckButton
          isSaving={isSaving}
          disabled={!isComplete}
          error={error}
          onClick={() => onAnswer({ type: "matching", matches: chosen as number[] })}
        >
          בדיקת ההתאמות
        </CheckButton>
      )}
    </div>
  );
}
