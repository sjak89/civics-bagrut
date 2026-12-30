"use client";

import { ChevronDown, LoaderCircle, RotateCcw } from "lucide-react";

import { ProgressRing } from "@/components/charts/progress-ring";
import { Burst } from "@/components/shared/burst";
import Link from "@/components/shared/link";
import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { ratings } from "@/features/practice/flashcard";
import { OpenGradeView } from "@/features/practice/open-grade";
import { Sources } from "@/features/practice/question-card";
import { useStartRound } from "@/features/practice/use-start-round";
import type { PracticeRound, PracticeStep } from "@/types/domain";

/** The result of a round, with every answer and its correction. */
export function RoundSummary({ round, steps }: { round: PracticeRound; steps: PracticeStep[] }) {
  const { start, isBusy, error } = useStartRound();
  const questions = steps.filter((step) => step.question.type !== "flashcard");
  const cards = steps.filter((step) => step.question.type === "flashcard");
  const scores = questions.flatMap((step) => step.result?.score ?? []);
  const average = scores.length
    ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
    : null;
  const known = cards.filter((step) => step.result?.isCorrect).length;
  const waiting = questions.filter((step) => step.result?.status === "waiting").length;
  const wrong = steps.filter((step) => step.result?.isCorrect === false).length;
  const onlyCards = questions.length === 0;

  return (
    <div className="space-y-6">
      {(onlyCards ? wrong === 0 : (average ?? 0) >= 80) && <Burst />}
      <Card className="p-6 sm:p-10">
        <div className="flex flex-col items-center text-center">
          {onlyCards ? (
            <ProgressRing value={(known / cards.length) * 100} label="כרטיסיות שידעת">
              <span className="text-3xl font-bold">
                {known}/{cards.length}
              </span>
            </ProgressRing>
          ) : (
            <ProgressRing value={average ?? 0} label="הציון הממוצע">
              <span className="text-4xl font-bold">{average ?? "?"}</span>
            </ProgressRing>
          )}
          <h2 className="mt-5 text-2xl font-bold">התרגול הסתיים</h2>
          <p className="mt-1.5 text-muted-foreground">
            {wrong === 0
              ? waiting > 0
                ? "הציון יושלם כשכל התשובות ייבדקו."
                : "כל הכבוד, אין מה לתקן."
              : onlyCards
                ? "הכרטיסיות שלא ידעת יחזרו קודם."
                : "אפשר לחזור עכשיו על מה שלא הצליח."}
          </p>
        </div>
        <Notice variant="success" role="status" className="mt-8">
          כל התשובות נשמרו, והן מופיעות בעמוד ההתקדמות.
          {waiting > 0 && " תשובה פתוחה שעוד לא נבדקה תחכה בעמוד התרגול."}
        </Notice>
        {error && (
          <Notice variant="error" role="alert" className="mt-3">
            {error}
          </Notice>
        )}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {wrong > 0 && (
            <Button
              size="lg"
              disabled={isBusy}
              onClick={() =>
                start("mistakes", {
                  mode: onlyCards ? "flashcards" : "mixed",
                  focus: onlyCards ? "all" : "mistakes",
                  difficulty: null,
                  count: Math.min(20, wrong),
                })
              }
            >
              {isBusy ? (
                <LoaderCircle className="animate-spin" aria-hidden />
              ) : (
                <RotateCcw aria-hidden />
              )}
              {onlyCards ? "עוד סבב כרטיסיות" : "תיקון הטעויות"}
            </Button>
          )}
          <Button asChild size="lg" variant={wrong > 0 ? "secondary" : "default"}>
            <Link href={routes.practiceMode(round.mode)}>תרגול חדש</Link>
          </Button>
        </div>
      </Card>

      <section>
        <h2 className="mb-4 text-xl font-semibold">התשובות שלך</h2>
        <Card className="divide-y">
          {steps.map((step) => (
            <details key={step.position} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-5 py-3 sm:px-6 [&::-webkit-details-marker]:hidden">
                <span className="line-clamp-2 min-w-0 flex-1 leading-snug">
                  {step.question.type === "matching"
                    ? `התאמה: ${step.question.terms.join(", ")}`
                    : step.question.prompt}
                </span>
                <ScoreBadge step={step} />
                <ChevronDown
                  className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="px-5 pb-5 sm:px-6">
                <Review step={step} />
              </div>
            </details>
          ))}
        </Card>
      </section>
    </div>
  );
}

function ScoreBadge({ step: { answer, result } }: { step: PracticeStep }) {
  if (answer?.type === "flashcard") {
    const { label } = ratings.find((item) => item.rating === answer.rating)!;
    const variant = { known: "success", almost: "warning", unknown: "destructive" } as const;
    return <Badge variant={variant[answer.rating]}>{label}</Badge>;
  }
  if (!result || result.score === null) return <Badge variant="ai">מחכה לבדיקה</Badge>;
  return <Badge variant={result.isCorrect ? "success" : "destructive"}>{result.score}</Badge>;
}

/** What was answered, and what is right. */
function Review({ step: { question, answer, result } }: { step: PracticeStep }) {
  if (!answer || !result) return null;
  const { solution } = result;
  return (
    <div className="space-y-3 leading-relaxed">
      {question.passage && <p className="rounded-lg bg-secondary p-4">{question.passage}</p>}
      {question.type === "multiple-choice" &&
        answer.type === "multiple-choice" &&
        solution.type === "multiple-choice" && (
          <>
            {!result.isCorrect && (
              <Line label="בחרת">{question.options[answer.selectedIndex]}</Line>
            )}
            <Line label="התשובה">{question.options[solution.correctIndex]}</Line>
            <p>{solution.explanation}</p>
          </>
        )}
      {answer.type === "fill-blank" && solution.type === "fill-blank" && (
        <>
          <Line label="כתבת">{answer.text}</Line>
          <Line label="התשובה">{solution.answer}</Line>
          {solution.explanation && <p>{solution.explanation}</p>}
        </>
      )}
      {question.type === "matching" &&
        solution.type === "matching" &&
        question.terms.map((term, index) => (
          <Line key={term} label={term}>
            {question.definitions[solution.matches[index]]}
          </Line>
        ))}
      {question.type === "flashcard" && solution.type === "flashcard" && (
        <>
          <p className="whitespace-pre-line">{question.back}</p>
          {solution.due && <Line label="החזרה הבאה">{solution.due}</Line>}
        </>
      )}
      {answer.type === "open" && <Line label="כתבת">{answer.text}</Line>}
      {solution.type === "open" && solution.grade && (
        <div className="pt-3">
          <OpenGradeView
            grade={solution.grade}
            rubric={solution.rubric}
            modelAnswer={solution.modelAnswer}
          />
        </div>
      )}
      <Sources sources={result.sources} />
    </div>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p className="whitespace-pre-line">
      <span className="font-semibold">{label}: </span>
      {children}
    </p>
  );
}
