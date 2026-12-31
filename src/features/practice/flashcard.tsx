"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import type { QuestionProps } from "@/features/practice/question-card";
import { cn } from "@/lib/utils";
import type { CardRating } from "@/types/domain";

const face =
  "col-start-1 row-start-1 flex min-h-72 sideways:min-h-32 flex-col items-center justify-center rounded-2xl border p-6 text-center backface-hidden";

export const ratings: { rating: CardRating; label: string; className: string }[] = [
  {
    rating: "unknown",
    label: "לא ידעתי",
    className: "bg-destructive-soft text-destructive hover:brightness-125",
  },
  {
    rating: "almost",
    label: "כמעט ידעתי",
    className: "bg-warning-soft text-warning hover:brightness-125",
  },
  {
    rating: "known",
    label: "ידעתי",
    className: "bg-success-soft text-success hover:brightness-125",
  },
];

export function Flashcard({ step: { question }, isSaving, error, onAnswer }: QuestionProps) {
  const [flipped, setFlipped] = useState(false);
  if (question.type !== "flashcard") return null;

  return (
    <div>
      <button
        type="button"
        onClick={() => setFlipped((value) => !value)}
        aria-label={
          flipped
            ? `ההגדרה: ${question.back}`
            : `המושג: ${question.prompt}. לחיצה תהפוך את הכרטיסייה`
        }
        className="block w-full rounded-2xl perspective-distant"
      >
        <span
          className={cn(
            "grid transition-transform duration-500 ease-out-soft transform-3d",
            flipped && "rotate-y-180",
          )}
        >
          <span className={cn(face, "bg-card shadow-card")}>
            <span className="text-3xl font-bold tracking-tight text-balance">
              {question.prompt}
            </span>
            <span className="mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground">
              <RotateCcw className="size-4" aria-hidden />
              נזכרים בהגדרה, ואז הופכים
            </span>
          </span>
          <span className={cn(face, "rotate-y-180 border-primary/20 bg-primary-soft")}>
            <span className="text-sm font-semibold text-primary">{question.prompt}</span>
            <span
              className={cn(
                "mt-3 max-w-[48ch] leading-relaxed font-medium whitespace-pre-line",
                question.back.length > 180 ? "text-base" : "text-xl",
              )}
            >
              {question.back}
            </span>
          </span>
        </span>
      </button>
      {error && (
        <Notice variant="error" role="alert" className="mt-5">
          {error}
        </Notice>
      )}
      <div role="group" aria-label="עד כמה ידעת?" className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
        {ratings.map(({ rating, label, className }) => (
          <Button
            key={rating}
            size="lg"
            disabled={!flipped || isSaving}
            onClick={() => onAnswer({ type: "flashcard", rating })}
            className={cn("px-2", className)}
          >
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
