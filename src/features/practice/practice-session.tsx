"use client";

import { ArrowRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ProgressRing } from "@/components/charts/progress-ring";
import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import type { PracticeAnswer } from "@/features/practice/answer-schema";
import { FlashcardCard } from "@/features/practice/flashcard-card";
import { MultipleChoiceCard } from "@/features/practice/multiple-choice-card";
import { OpenQuestionCard } from "@/features/practice/open-question-card";
import { useAnswerSaver, type AnswerSaveState } from "@/features/practice/use-answer-saver";
import type { PracticeItem, PracticeMode } from "@/types/domain";

export function PracticeSession({
  mode,
  title,
  items: initialItems,
}: {
  mode: PracticeMode;
  title: string;
  items: PracticeItem[];
}) {
  // The round stays as it began, also when the server renders the page again.
  const [items] = useState(initialItems);
  const [results, setResults] = useState<boolean[]>([]);
  const saver = useAnswerSaver(mode, items.length);
  const index = results.length;
  const item = items[index];

  function record(success: boolean, answer: PracticeAnswer) {
    saver.save(index, answer);
    setResults([...results, success]);
  }

  function restart() {
    saver.startOver();
    setResults([]);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-2">
        <Button asChild variant="ghost" size="icon" className="-ms-2">
          <Link href={routes.practice} aria-label="חזרה לתרגול">
            <ArrowRight className="size-5!" />
          </Link>
        </Button>
        <h1 className="flex-1 text-xl font-bold">{title}</h1>
        <span className="text-sm text-muted-foreground tabular-nums">
          {Math.min(index + 1, items.length)} מתוך {items.length}
        </span>
      </div>
      <Progress value={(index / items.length) * 100} label="התקדמות בתרגול" className="mb-6" />

      {item ? (
        <Card
          key={item.id}
          className="animate-in p-5 duration-300 fade-in-0 slide-in-from-bottom-2 sm:p-8"
        >
          <Badge variant="primary" className="mb-4">
            {item.topic}
          </Badge>
          {item.type === "multiple-choice" && (
            <MultipleChoiceCard question={item} onDone={record} />
          )}
          {item.type === "open" && <OpenQuestionCard question={item} onDone={record} />}
          {item.type === "flashcard" && <FlashcardCard card={item} onDone={record} />}
        </Card>
      ) : (
        <SessionSummary
          items={items}
          results={results}
          saveState={saver.state}
          onRetrySave={saver.retry}
          onRestart={restart}
        />
      )}
    </div>
  );
}

function SessionSummary({
  items,
  results,
  saveState,
  onRetrySave,
  onRestart,
}: {
  items: PracticeItem[];
  results: boolean[];
  saveState: AnswerSaveState;
  onRetrySave: () => void;
  onRestart: () => void;
}) {
  const succeeded = results.filter(Boolean).length;
  const review = items.filter((_, index) => !results[index]);
  return (
    <Card className="p-6 sm:p-10">
      <div className="flex flex-col items-center text-center">
        <ProgressRing value={(succeeded / items.length) * 100} label="הצלחה בתרגול">
          <span className="text-3xl font-bold">
            {succeeded}/{items.length}
          </span>
        </ProgressRing>
        <h2 className="mt-5 text-2xl font-bold">התרגול הסתיים</h2>
        <p className="mt-1.5 text-muted-foreground">
          {review.length === 0
            ? "כל התשובות היו נכונות או מלאות."
            : "אלה הנושאים שכדאי לחזור עליהם:"}
        </p>
        {review.length > 0 && (
          <ul className="mt-4 flex flex-wrap justify-center gap-2">
            {[...new Set(review.map((item) => item.topic))].map((topic) => (
              <li key={topic}>
                <Badge>{topic}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div role="status" className="mt-8">
        {saveState.status === "saving" && (
          <p className="text-center text-sm text-muted-foreground">שומרים את התוצאה</p>
        )}
        {saveState.status === "saved" && (
          <Notice variant="success">התוצאה נשמרה, והיא מופיעה בעמוד ההתקדמות.</Notice>
        )}
        {saveState.status === "error" && (
          <Notice variant="error">
            <p>חלק מהתשובות לא נשמרו. {saveState.message}</p>
            <button
              type="button"
              onClick={onRetrySave}
              className="min-h-10 font-semibold underline underline-offset-4"
            >
              שמירה מחדש
            </button>
          </Notice>
        )}
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Button size="lg" onClick={onRestart}>
          <RotateCcw aria-hidden />
          תרגול מחדש
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href={routes.practice}>לבחירת תרגול אחר</Link>
        </Button>
      </div>
    </Card>
  );
}
