"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { PracticeAnswer } from "@/features/practice/answer-schema";
import { cn } from "@/lib/utils";
import type { Flashcard } from "@/types/domain";

const face =
  "col-start-1 row-start-1 flex min-h-72 flex-col items-center justify-center rounded-2xl border p-7 text-center backface-hidden";

export function FlashcardCard({
  card,
  onDone,
}: {
  card: Flashcard;
  onDone: (success: boolean, answer: PracticeAnswer) => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const done = (known: boolean) =>
    onDone(known, { type: "flashcard", flashcardId: card.id, known });

  return (
    <div>
      <button
        type="button"
        onClick={() => setFlipped((value) => !value)}
        aria-label={
          flipped ? `ההגדרה: ${card.definition}` : `המושג: ${card.term}. לחיצה תהפוך את הכרטיסייה`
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
            <span className="text-3xl font-bold tracking-tight">{card.term}</span>
            <span className="mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground">
              <RotateCcw className="size-4" aria-hidden />
              לחיצה חושפת את ההגדרה
            </span>
          </span>
          <span className={cn(face, "rotate-y-180 border-primary/20 bg-primary-soft")}>
            <span className="text-sm font-semibold text-primary">{card.term}</span>
            <span className="mt-3 max-w-[36ch] text-xl leading-relaxed font-medium">
              {card.definition}
            </span>
          </span>
        </span>
      </button>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button size="lg" variant="secondary" disabled={!flipped} onClick={() => done(false)}>
          לחזור על זה
        </Button>
        <Button size="lg" disabled={!flipped} onClick={() => done(true)}>
          ידעתי
        </Button>
      </div>
    </div>
  );
}
