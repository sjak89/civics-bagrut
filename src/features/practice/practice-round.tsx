"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { CloseButton } from "@/components/ui/close-button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { difficultyNames, roundTitle } from "@/features/practice/modes";
import { QuestionCard } from "@/features/practice/question-card";
import { RoundSummary } from "@/features/practice/round-summary";
import { callApi, SAVE_MS } from "@/lib/api/client";
import type {
  CardRating,
  PracticeAnswer,
  PracticeResult,
  PracticeRound,
  PracticeStep,
} from "@/types/domain";

/** What a rated card shows until the server says when it comes back. */
const guess = (rating: CardRating): PracticeResult => ({
  status: "graded",
  score: null,
  isCorrect: rating === "known",
  solution: { type: "flashcard", due: "" },
  sources: [],
});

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
  /** The cards that are still being saved, one after the other. */
  const cards = useRef(Promise.resolve());
  /** The card that the round went back to, because it was not saved. */
  const failed = useRef<number | null>(null);
  const step = steps[index];
  const shown = useRef(index);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    // Only after the new question is there, because the one before had another height.
    window.scrollTo({ top: 0, behavior: "instant" });
    // Screen readers continue from the top of the new question.
    heading.current?.focus({ preventScroll: true });
  }, [index]);
  /** A card that was not saved is answered again, and then the round goes on after the others. */
  const nextOpen = steps.findIndex((item, place) => place !== index && item.result === null);
  const answered = steps.filter((item) => item.result !== null).length;

  const keep = (position: number, change: Partial<PracticeStep>) =>
    setSteps((current) =>
      current.map((item) => (item.position === position ? { ...item, ...change } : item)),
    );
  const save = (position: number, answer: PracticeAnswer) =>
    callApi<{ result: PracticeResult; gradingError: string | null }>(
      `/api/practice/rounds/${round.id}/answers`,
      // Only an open answer waits for the AI. An answer that is sent again counts once.
      { body: { position, answer }, timeoutMs: answer.type === "open" ? undefined : SAVE_MS },
    );

  /** The student rates a card alone, so the next one comes at once and the save follows. */
  function rate(answer: Extract<PracticeAnswer, { type: "flashcard" }>) {
    const { position } = step;
    keep(position, { answer, result: guess(answer.rating) });
    next();
    cards.current = cards.current.then(async () => {
      const response = await save(position, answer);
      if (response.ok) return keep(position, { result: response.data.result });
      failed.current = position;
      keep(position, { answer: null, result: null });
      setIndex(index);
      setError(response.message);
    });
  }

  async function send(answer: PracticeAnswer) {
    setError(null);
    if (failed.current === step.position) failed.current = null;
    if (answer.type === "flashcard" && nextOpen !== -1) return rate(answer);
    setSaving(true);
    await cards.current;
    if (failed.current !== null) return setSaving(false);
    const response = await save(step.position, answer);
    setSaving(false);
    if (!response.ok) {
      setError(response.message);
      return;
    }
    const { result, gradingError } = response.data;
    keep(step.position, { answer, result });
    setError(gradingError);
    // A card was already turned over, so there is nothing more to show.
    if (answer.type === "flashcard") next();
  }

  function next() {
    setError(null);
    setIndex(nextOpen === -1 ? steps.length : nextOpen);
    // The other pages show what this round changed, also when the student goes back to them.
    if (nextOpen === -1) router.refresh();
  }

  return (
    <div className="mx-auto max-w-3xl" data-task>
      <div className="mb-3 flex items-center gap-2 sm:mb-6">
        <h1 ref={heading} tabIndex={-1} className="flex-1 text-xl font-bold outline-none">
          {roundTitle(round.mode, round.focus)}
        </h1>
        <span className="text-sm text-muted-foreground tabular-nums">
          {Math.min(index + 1, steps.length)} מתוך {steps.length}
        </span>
        <CloseButton href={routes.practice} aria-label="חזרה לתרגול" className="-me-1.5" />
      </div>
      <Progress
        value={(answered / steps.length) * 100}
        label="התקדמות בתרגול"
        className="mb-4 sm:mb-6"
      />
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
            draftKey={`practice ${round.id} ${step.position}`}
            isSaving={isSaving}
            error={error}
            isLast={nextOpen === -1}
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
