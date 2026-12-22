"use client";

import { Clock, FileText, Flag, ListChecks, Play, RotateCcw } from "lucide-react";
import { useState } from "react";

import { Notice } from "@/components/shared/notice";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { useCountdown } from "@/hooks/use-countdown";
import { formatClock, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MockExam } from "@/types/domain";

type Phase = "intro" | "running" | "done";

export function ExamSimulator({ exam }: { exam: MockExam }) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [partIndex, setPartIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { secondsLeft, expired, reset } = useCountdown(
    exam.durationMinutes * 60,
    phase === "running",
  );

  const questions = exam.parts.flatMap((part) => part.questions);
  const isAnswered = (id: string) => (answers[id] ?? "").trim().length > 0;
  const answeredCount = questions.filter((question) => isAnswered(question.id)).length;
  const numberOf = (id: string) => questions.findIndex((question) => question.id === id) + 1;

  function start() {
    reset();
    setAnswers({});
    setFlagged([]);
    setPhase("running");
    goToPart(0);
  }

  function goToPart(index: number) {
    setPartIndex(index);
    window.scrollTo({ top: 0 });
  }

  function finish() {
    setConfirmOpen(false);
    setPhase("done");
    window.scrollTo({ top: 0 });
  }

  if (phase === "intro") {
    return (
      <div className="space-y-6">
        <PageHeader
          title="סימולטור בגרות"
          description="בחינה מלאה עם שעון, לפי מבנה הפרקים והניקוד של שאלון 34281."
        />
        <Notice variant="sample">
          הקטעים והשאלות נכתבו לדוגמה ואינם מבחינה אמיתית. התשובות לא נשמרות ולא מקבלות ציון.
        </Notice>
        <Card className="overflow-hidden rounded-2xl">
          <div className="p-6 sm:p-8">
            <h2 className="text-2xl font-bold">{exam.title}</h2>
            <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-4">
              {[
                { icon: Clock, label: "משך", value: formatDuration(exam.durationMinutes) },
                { icon: ListChecks, label: "מבנה", value: `${exam.parts.length} פרקים` },
                { icon: FileText, label: "שאלות", value: String(questions.length) },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-md bg-primary-soft text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
          <ol className="divide-y border-y">
            {exam.parts.map((part) => (
              <li
                key={part.id}
                className="flex items-start justify-between gap-5 px-6 py-4 sm:px-8"
              >
                <div>
                  <h3 className="font-semibold">{part.title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                    {part.instructions}
                  </p>
                </div>
                <span className="shrink-0 font-semibold">{part.points} נק׳</span>
              </li>
            ))}
          </ol>
          <div className="flex p-6 sm:px-8">
            <Button size="lg" className="w-full sm:w-auto" onClick={start}>
              <Play className="fill-current" aria-hidden />
              התחלת הסימולציה
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (phase === "done") {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader title="הסימולציה הסתיימה" />
        <Card className="p-6 sm:p-8">
          <p className="text-4xl font-bold tracking-tight">
            {answeredCount} מתוך {questions.length}
          </p>
          <p className="mt-1 text-muted-foreground">
            שאלות נענו, ונשארו {formatClock(secondsLeft)} על השעון
          </p>
          <Notice variant="disconnected" className="mt-6">
            בדיקה וציון של תשובות פתוחות עוד לא פעילים, ולכן אין כאן ציון.
          </Notice>
          <ul className="mt-6 divide-y border-y">
            {exam.parts.map((part) => (
              <li key={part.id} className="flex items-center justify-between py-3.5">
                <span className="font-medium">{part.title}</span>
                <span className="text-sm text-muted-foreground">
                  {part.questions.filter((question) => isAnswered(question.id)).length} מתוך{" "}
                  {part.questions.length} נענו
                </span>
              </li>
            ))}
          </ul>
          <Button size="lg" className="mt-6 w-full sm:w-auto" onClick={() => setPhase("intro")}>
            <RotateCcw aria-hidden />
            חזרה לתחילת הסימולטור
          </Button>
        </Card>
      </div>
    );
  }

  const part = exam.parts[partIndex];
  const isLastPart = partIndex === exam.parts.length - 1;

  return (
    <div className="space-y-5">
      <h1 className="sr-only">{exam.title}</h1>
      <Card className="sticky top-[calc(4.25rem+env(safe-area-inset-top))] z-20 flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
        <span
          role="timer"
          aria-label="הזמן שנותר"
          className={cn(
            "inline-flex items-center gap-2 text-lg font-semibold tabular-nums",
            secondsLeft <= 600 && "text-destructive",
          )}
        >
          <Clock className="size-5 text-muted-foreground" aria-hidden />
          {formatClock(secondsLeft)}
        </span>
        <span className="hidden text-sm text-muted-foreground sm:block">
          {answeredCount} מתוך {questions.length} נענו
        </span>
        <Button size="sm" variant="secondary" onClick={() => setConfirmOpen(true)}>
          הגשה
        </Button>
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 space-y-5">
          <Card className="p-5 sm:p-7">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-2xl font-bold">{part.title}</h2>
              <span className="shrink-0 text-sm text-muted-foreground">{part.points} נקודות</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-muted-foreground">{part.instructions}</p>
            {part.source && (
              <blockquote className="mt-5 rounded-lg bg-secondary p-5">
                <p className="text-sm font-semibold text-muted-foreground">{part.source.title}</p>
                <p className="mt-2 text-[1.0625rem] leading-loose">{part.source.text}</p>
              </blockquote>
            )}
          </Card>

          {part.questions.map((question) => {
            const isFlagged = flagged.includes(question.id);
            return (
              <Card key={question.id} id={question.id} className="scroll-mt-40 p-5 sm:p-7">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      שאלה {numberOf(question.id)}, {question.points} נקודות
                    </p>
                    <h3
                      id={`${question.id}-prompt`}
                      className="mt-1 text-lg leading-relaxed font-semibold"
                    >
                      {question.prompt}
                    </h3>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-pressed={isFlagged}
                    aria-label={`סימון שאלה ${numberOf(question.id)} לחזרה`}
                    className={cn(
                      "-me-2 -mt-1",
                      isFlagged ? "text-warning" : "text-muted-foreground",
                    )}
                    onClick={() =>
                      setFlagged((current) =>
                        isFlagged
                          ? current.filter((id) => id !== question.id)
                          : [...current, question.id],
                      )
                    }
                  >
                    <Flag className={cn("size-5!", isFlagged && "fill-current")} aria-hidden />
                  </Button>
                </div>
                <Textarea
                  aria-labelledby={`${question.id}-prompt`}
                  value={answers[question.id] ?? ""}
                  onChange={(event) =>
                    setAnswers((current) => ({ ...current, [question.id]: event.target.value }))
                  }
                  placeholder="התשובה שלך"
                  className="mt-4"
                />
              </Card>
            );
          })}

          <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-between">
            <Button
              size="lg"
              variant="secondary"
              disabled={partIndex === 0}
              onClick={() => goToPart(partIndex - 1)}
            >
              לפרק הקודם
            </Button>
            {isLastPart ? (
              <Button size="lg" onClick={() => setConfirmOpen(true)}>
                הגשת הבחינה
              </Button>
            ) : (
              <Button size="lg" onClick={() => goToPart(partIndex + 1)}>
                לפרק הבא
              </Button>
            )}
          </div>
        </div>

        <Card className="order-first p-4 lg:sticky lg:top-38 lg:order-none lg:p-5">
          <nav aria-label="פרקי הבחינה">
            <ol className="scrollbar-none flex gap-2 overflow-x-auto lg:flex-col lg:gap-1">
              {exam.parts.map((item, index) => (
                <li key={item.id} className="flex-1">
                  <button
                    type="button"
                    aria-current={index === partIndex ? "step" : undefined}
                    onClick={() => goToPart(index)}
                    className={cn(
                      "flex min-h-11 w-full flex-col items-center gap-2 rounded-md px-3 py-2.5 transition-colors focus-visible:-outline-offset-2 lg:flex-row lg:justify-between",
                      index === partIndex ? "bg-primary-soft text-primary" : "hover:bg-accent",
                    )}
                  >
                    <span className="text-sm font-medium whitespace-nowrap">
                      <span className="hidden sm:inline">פרק </span>
                      {item.title.replace("פרק ", "")}
                    </span>
                    <span className="flex gap-1">
                      {item.questions.map((question) => (
                        <span
                          key={question.id}
                          aria-hidden
                          className={cn(
                            "size-2.5 rounded-full",
                            flagged.includes(question.id)
                              ? "bg-[#d98a1f]"
                              : isAnswered(question.id)
                                ? "bg-primary"
                                : "bg-input",
                          )}
                        />
                      ))}
                    </span>
                    <span className="sr-only">
                      {item.questions.filter((question) => isAnswered(question.id)).length} נענו
                      מתוך {item.questions.length}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <ul className="mt-4 hidden space-y-1.5 border-t pt-4 text-[0.8125rem] text-muted-foreground lg:block">
            {[
              { color: "bg-primary", label: "נענתה" },
              { color: "bg-[#d98a1f]", label: "סומנה לחזרה" },
              { color: "bg-input", label: "עוד לא נענתה" },
            ].map((item) => (
              <li key={item.label} className="flex items-center gap-2">
                <span className={cn("size-2.5 rounded-full", item.color)} aria-hidden />
                {item.label}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Dialog
        open={confirmOpen || expired}
        onOpenChange={(open) => !expired && setConfirmOpen(open)}
      >
        <DialogContent>
          <DialogTitle>{expired ? "הזמן נגמר" : "להגיש את הבחינה?"}</DialogTitle>
          <DialogDescription>
            {answeredCount === questions.length
              ? "כל השאלות נענו."
              : `${questions.length - answeredCount} שאלות עוד לא נענו.`}
            {!expired && " אחרי ההגשה אי אפשר לחזור ולערוך."}
          </DialogDescription>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button onClick={finish}>הגשה</Button>
            {!expired && (
              <DialogClose asChild>
                <Button variant="secondary">חזרה לבחינה</Button>
              </DialogClose>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
