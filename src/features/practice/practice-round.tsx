"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { CloseButton } from "@/components/ui/close-button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { difficultyNames, roundTitle } from "@/features/practice/modes";
import { QuestionCard } from "@/features/practice/question-card";
import { RoundSummary } from "@/features/practice/round-summary";
import { callApi } from "@/lib/api/client";
import type { PracticeAnswer, PracticeResult, PracticeRound } from "@/types/domain";

/** Goes through a round. Every answer is saved at once, so the round can be continued later. */
export function PracticeRoundView({ round }: { round: PracticeRound }) {
  const router = useRouter();
  const [steps, setSteps] = useState(round.steps);
  const [index, setIndex] = useState(() => {
    const open = round.steps.findIndex((step) => step.result === null);
    return open === -1 ? round.steps.length : open;
  });
  const [isSaving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = steps[index];
  const answered = steps.filter((item) => item.result !== null).length;

  async function send(answer: PracticeAnswer) {
    setSaving(true);
    setError(null);
    const response = await callApi<{ result: PracticeResult; gradingError: string | null }>(
      `/api/practice/rounds/${round.id}/answers`,
      { body: { position: step.position, answer } },
    );
    setSaving(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    const { result, gradingError } = response.data;
    setSteps((current) =>
      current.map((item) => (item.position === step.position ? { ...item, answer, result } : item)),
    );
    setError(gradingError);
    // A card was already turned over, so there is nothing more to show.
    if (answer.type === "flashcard") next();
  }

  function next() {
    setError(null);
    setIndex((current) => current + 1);
    // The other pages show what this round changed, also when the student goes back to them.
    if (index === steps.length - 1) router.refresh();
    window.scrollTo({ top: 0 });
    // Screen readers continue from the top of the new question.
    heading.current?.focus({ preventScroll: true });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-2">
        <h1 ref={heading} tabIndex={-1} className="flex-1 text-xl font-bold outline-none">
          {roundTitle(round.mode, round.focus)}
        </h1>
        <span className="text-sm text-muted-foreground tabular-nums">
          {Math.min(index + 1, steps.length)} מתוך {steps.length}
        </span>
        <CloseButton href={routes.practice} aria-label="חזרה לתרגול" className="-me-1.5" />
      </div>
      <Progress value={(answered / steps.length) * 100} label="התקדמות בתרגול" className="mb-6" />
      {round.note && index === 0 && (
        <Notice variant="warning" className="mb-6">
          {round.note}
        </Notice>
      )}

      {step ? (
        <Card
          key={step.position}
          className="animate-in p-5 duration-300 fade-in-0 slide-in-from-bottom-2 sm:p-8"
        >
          {step.question.type !== "flashcard" && (
            <div className="mb-4 flex flex-wrap gap-2">
              {/* The name of the concept may be the answer. */}
              {step.result && <Badge variant="primary">{step.question.topic}</Badge>}
              {step.question.difficulty && (
                <Badge>רמה: {difficultyNames[step.question.difficulty]}</Badge>
              )}
            </div>
          )}
          <QuestionCard
            step={step}
            isSaving={isSaving}
            error={error}
            isLast={index === steps.length - 1}
            onAnswer={send}
            onNext={next}
          />
        </Card>
      ) : (
        <RoundSummary round={round} steps={steps} />
      )}
    </div>
  );
}
