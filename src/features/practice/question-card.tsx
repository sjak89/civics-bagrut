"use client";

import { ArrowLeft, LoaderCircle } from "lucide-react";
import * as React from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { SourceLink } from "@/features/materials/source-link";
import { FillBlank } from "@/features/practice/fill-blank";
import { Flashcard } from "@/features/practice/flashcard";
import { Matching } from "@/features/practice/matching";
import { MultipleChoice } from "@/features/practice/multiple-choice";
import { OpenQuestion } from "@/features/practice/open-question";
import { showBelow } from "@/lib/show-below";
import { cn } from "@/lib/utils";
import type { KnowledgeSource, PracticeAnswer, PracticeStep } from "@/types/domain";

export interface QuestionProps {
  step: PracticeStep;
  /** Where an answer that was not sent yet is kept on the device. */
  draftKey: string;
  isSaving: boolean;
  /** Why the answer was not saved, or saved and not graded. */
  error: string | null;
  isLast: boolean;
  onAnswer: (answer: PracticeAnswer) => void;
  onNext: () => void;
}

/** One question of a round, before and after it was answered. */
export function QuestionCard(props: QuestionProps) {
  switch (props.step.question.type) {
    case "multiple-choice":
      return <MultipleChoice {...props} />;
    case "open":
      return <OpenQuestion {...props} />;
    case "fill-blank":
      return <FillBlank {...props} />;
    case "matching":
      return <Matching {...props} />;
    case "flashcard":
      return <Flashcard {...props} />;
  }
}

/** The invented case and the question itself. */
export function Prompt({
  passage,
  children,
}: {
  passage: string | null;
  children: React.ReactNode;
}) {
  return (
    <>
      {passage && (
        <blockquote className="mb-5 rounded-lg bg-secondary p-4 leading-relaxed whitespace-pre-line sm:p-5">
          {passage}
        </blockquote>
      )}
      <h2 className="text-xl leading-relaxed font-semibold text-pretty whitespace-pre-line">
        {children}
      </h2>
    </>
  );
}

/** The button under a question that was not answered yet. */
export function CheckButton({
  isSaving,
  disabled,
  error,
  children,
  onClick,
}: {
  isSaving: boolean;
  disabled: boolean;
  error: string | null;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <div className="mt-6">
      {error && (
        <Notice variant="error" role="alert" className="mb-4">
          {error}
        </Notice>
      )}
      <div className="flex justify-end">
        <Button
          size="lg"
          className="w-full sm:w-auto"
          disabled={disabled || isSaving}
          onClick={onClick}
        >
          {isSaving && <LoaderCircle className="animate-spin" aria-hidden />}
          {children}
        </Button>
      </div>
    </div>
  );
}

/** Whether the answer was right, why, and where it is in the student's documents. */
export function Verdict({
  isCorrect,
  title,
  sources,
  children,
}: {
  isCorrect: boolean;
  title: string;
  sources: KnowledgeSource[];
  children?: React.ReactNode;
}) {
  // On a phone the explanation begins below the screen, behind the button that goes on.
  const place = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => showBelow(place.current), []);
  return (
    <div
      ref={place}
      className="mt-5 animate-in scroll-mt-20 scroll-mb-[calc(11.5rem+env(safe-area-inset-bottom))] rounded-lg bg-secondary p-4 duration-300 fade-in-0 slide-in-from-bottom-2 sm:p-5 lg:scroll-mb-24"
    >
      <p className={cn("font-semibold", isCorrect ? "text-success" : "text-destructive")}>
        {title}
      </p>
      {children}
      <Sources sources={sources} />
    </div>
  );
}

const SOURCES_SHOWN = 3;

export function Sources({ sources }: { sources: KnowledgeSource[] }) {
  // Several facts of one page need only one link.
  const places = [
    ...new Map(sources.map((source) => [`${source.documentId} ${source.page}`, source])).values(),
  ].slice(0, SOURCES_SHOWN);
  if (places.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 text-sm">
      <span className="text-muted-foreground">בחומרים שלך:</span>
      {places.map((source) => (
        <SourceLink key={source.factId} {...source} />
      ))}
    </div>
  );
}

/** Goes on after the answer was checked. */
export function NextButton({ isLast, onNext }: { isLast: boolean; onNext: () => void }) {
  return (
    // On a phone it stays above the bottom bar, however long the explanation is.
    <div className="sticky bottom-(--above-nav) mt-6 flex justify-end lg:static">
      <Button size="lg" className="w-full shadow-lift sm:w-auto" onClick={onNext}>
        {isLast ? "לסיכום" : "המשך"}
        <ArrowLeft aria-hidden />
      </Button>
    </div>
  );
}
