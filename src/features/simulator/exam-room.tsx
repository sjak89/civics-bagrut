"use client";

import { CircleAlert, Clock, CloudCheck, CloudOff, Flag, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import Link from "@/components/shared/link";
import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { CloseButton } from "@/components/ui/close-button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { MAX_ANSWER_LENGTH } from "@/features/simulator/schemas";
import { useDeadline } from "@/features/simulator/use-deadline";
import { useExamAnswers, type SaveState } from "@/features/simulator/use-exam-answers";
import { useHydrated } from "@/hooks/use-hydrated";
import { callApi, SAVE_MS } from "@/lib/api/client";
import { countLabel, formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { WrittenExam, WrittenExamAnswer, WrittenExamQuestion } from "@/types/domain";

const LAST_MINUTES = 10 * 60;
const SUBMIT_AGAIN_MS = 4000;
export const optionLetters = ["א", "ב", "ג", "ד", "ה", "ו"];

export function ExamRoom({ exam }: { exam: WrittenExam }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { answers, state, change, flush } = useExamAnswers(exam.id, exam.answers);
  const { secondsLeft, expired } = useDeadline(exam.id, exam.deadlineAt);
  const [partIndex, setPartIndex] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const target = useRef<string | null>(null);
  const partList = useRef<HTMLOListElement>(null);

  const isAnswered = (id: string) => {
    const answer = answers[id];
    return answer !== undefined && (answer.selected !== null || answer.text.trim() !== "");
  };
  const groups = exam.parts.flatMap((part, partOf) =>
    part.groups.map((group, index) => {
      const questions = exam.questions.filter(
        (question) => question.part === partOf && question.group === index,
      );
      const answered = questions.filter((question) => isAnswered(question.id)).length;
      return { ...group, part: partOf, questions, answered };
    }),
  );
  const required = groups.reduce((sum, group) => sum + group.required, 0);
  const done = groups.reduce((sum, group) => sum + Math.min(group.answered, group.required), 0);

  const part = exam.parts[partIndex];
  const own = groups.filter((group) => group.part === partIndex);
  const passages = new Set(
    own.flatMap((group) => group.questions.map((question) => question.passage)),
  );
  const sharedPassage =
    passages.size === 1 && own.flatMap((group) => group.questions).length > 1
      ? [...passages][0]
      : null;
  const isLastPart = partIndex === exam.parts.length - 1;

  /** Goes to a question, or to the start of a part. */
  function goTo(index: number, questionId?: string) {
    if (index === partIndex) {
      if (questionId) document.getElementById(questionId)?.scrollIntoView();
      return;
    }
    target.current = questionId ?? null;
    setPartIndex(index);
  }
  useEffect(() => {
    // On a phone the parts are in one row, which is wider than the screen.
    partList.current?.children[partIndex]?.scrollIntoView({ block: "nearest", inline: "start" });
    const element = target.current && document.getElementById(target.current);
    if (element) element.scrollIntoView();
    else window.scrollTo({ top: 0 });
    target.current = null;
  }, [partIndex]);

  /** `isLate`: the time is over, so what could not be saved is given up. */
  async function submit(isLate: boolean) {
    setIsSubmitting(true);
    setError(null);
    const saved = await flush();
    if (!saved && !isLate) {
      setIsSubmitting(false);
      setError("חלק מהתשובות עוד לא נשמרו, כי אין חיבור לשרת. אפשר לנסות שוב.");
      return false;
    }
    const result = await callApi(`/api/exams/${exam.id}/submit`, { timeoutMs: SAVE_MS });
    if (!result.ok) {
      setIsSubmitting(false);
      setError(result.message);
      return false;
    }
    router.replace(routes.exam(exam.id));
    router.refresh();
    return true;
  }

  const isOver = expired || state === "closed";
  const submitLate = useEffectEvent(() => submit(true));
  useEffect(() => {
    if (!isOver) return;
    let timer: number;
    let stopped = false;
    const attempt = async () => {
      const done = await submitLate();
      if (!done && !stopped) timer = window.setTimeout(attempt, SUBMIT_AGAIN_MS);
    };
    timer = window.setTimeout(attempt, 0);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [isOver]);

  return (
    <div className="min-h-dvh pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-20 border-b bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-5 sm:px-6 lg:px-8">
          <h1 className="hidden min-w-0 flex-1 truncate font-semibold md:block">{exam.title}</h1>
          {exam.deadlineAt && (
            <span
              role="timer"
              aria-label="הזמן שנותר"
              className={cn(
                "inline-flex min-w-24 items-center gap-2 text-lg font-semibold tabular-nums",
                secondsLeft !== null && secondsLeft <= LAST_MINUTES && "text-destructive",
              )}
            >
              <Clock className="size-5 opacity-70" aria-hidden />
              {secondsLeft === null ? "--:--" : formatClock(secondsLeft)}
            </span>
          )}
          <SaveIndicator state={state} />
          <Button
            size="sm"
            className="ms-auto md:ms-0"
            disabled={!hydrated}
            onClick={() => setConfirmOpen(true)}
          >
            הגשה
          </Button>
          <CloseButton
            aria-label="יציאה מהבחינה"
            className="-me-1.5 sm:-ms-2"
            onClick={() => setLeaveOpen(true)}
          />
        </div>
        <Progress
          value={(done / required) * 100}
          label={`${done} מתוך ${required} תשובות`}
          className="h-1 rounded-none"
        />
      </header>

      <main
        id="main"
        className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-5 px-4 pt-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:px-8"
      >
        <Card className="order-first min-w-0 p-3 lg:sticky lg:top-22 lg:order-last lg:p-5">
          <nav aria-label="שאלות הבחינה">
            <p className="mb-3 hidden text-sm text-muted-foreground lg:block">
              {done} מתוך {required} תשובות
            </p>
            <ol
              ref={partList}
              className="-m-1 scrollbar-none flex gap-4 overflow-x-auto p-1 lg:m-0 lg:flex-col lg:p-0"
            >
              {exam.parts.map((item, index) => (
                <li key={item.title} className="shrink-0">
                  <button
                    type="button"
                    aria-current={index === partIndex ? "step" : undefined}
                    onClick={() => goTo(index)}
                    className={cn(
                      "flex min-h-11 items-center rounded-md px-1 text-sm font-medium whitespace-nowrap transition-colors",
                      index === partIndex ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {item.title}
                  </button>
                  <ul className="flex gap-1.5 lg:flex-wrap">
                    {exam.questions
                      .filter((question) => question.part === index)
                      .map((question) => (
                        <li key={question.id}>
                          <QuestionButton
                            question={question}
                            isAnswered={isAnswered(question.id)}
                            isFlagged={answers[question.id]?.isFlagged ?? false}
                            onClick={() => goTo(index, question.id)}
                          />
                        </li>
                      ))}
                  </ul>
                </li>
              ))}
            </ol>
          </nav>
          <ul className="mt-5 hidden space-y-1.5 border-t pt-4 text-[0.8125rem] text-muted-foreground lg:block">
            {[
              { color: "bg-primary", label: "נענתה" },
              { color: "bg-warning-soft ring-1 ring-warning", label: "סומנה לחזרה" },
              { color: "bg-secondary ring-1 ring-input", label: "עוד לא נענתה" },
            ].map((item) => (
              <li key={item.label} className="flex items-center gap-2">
                <span className={cn("size-3 rounded-[4px]", item.color)} aria-hidden />
                {item.label}
              </li>
            ))}
          </ul>
        </Card>

        <div className="min-w-0 space-y-5">
          <section className="px-1">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-2xl font-bold">{part.title}</h2>
              <span className="shrink-0 text-sm text-muted-foreground">{part.points} נקודות</span>
            </div>
            <p className="mt-1.5 max-w-[65ch] leading-relaxed text-muted-foreground">
              {part.instructions}
            </p>
          </section>
          {sharedPassage && (
            <Card className="p-5 sm:p-7">
              <Passage text={sharedPassage} />
            </Card>
          )}
          {own.map((group, index) => (
            <div key={index} className="space-y-5">
              {group.questions.length > group.required && (
                <p className="px-1 text-sm font-medium" aria-live="polite">
                  {`${group.answered} מתוך ${countLabel(group.required, "תשובה אחת", "תשובות")} לבחירה מהשאלות הבאות`}
                </p>
              )}
              {group.answered > group.required && (
                <Notice variant="warning" role="status">
                  ענית על יותר שאלות מהנדרש. רק{" "}
                  {countLabel(group.required, "התשובה הראשונה", "התשובות הראשונות")} לפי הסדר תיבדק
                  ותקבל ניקוד. כדי לבחור אחרת אפשר למחוק תשובה.
                </Notice>
              )}
              {group.questions.map((question) => (
                <QuestionCard
                  key={question.id}
                  question={question}
                  answer={answers[question.id]}
                  showPassage={!sharedPassage}
                  disabled={!hydrated || isOver}
                  onChange={(value) => change(question.id, value)}
                />
              ))}
            </div>
          ))}
          <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-between">
            <Button
              size="lg"
              variant="secondary"
              disabled={partIndex === 0}
              onClick={() => goTo(partIndex - 1)}
            >
              לפרק הקודם
            </Button>
            {isLastPart ? (
              <Button size="lg" onClick={() => setConfirmOpen(true)}>
                הגשת הבחינה
              </Button>
            ) : (
              <Button size="lg" onClick={() => goTo(partIndex + 1)}>
                לפרק הבא
              </Button>
            )}
          </div>
          <p className="px-1 text-sm text-muted-foreground">
            השאלות נכתבו על ידי AI מהחומרים שלך, והן לא מבחינה רשמית.{" "}
            <button
              type="button"
              onClick={() => setLeaveOpen(true)}
              className="min-h-11 font-medium text-primary underline-offset-4 hover:underline"
            >
              יציאה בלי להגיש
            </button>
          </p>
        </div>
      </main>

      <Dialog open={isOver || confirmOpen} onOpenChange={(open) => !isOver && setConfirmOpen(open)}>
        <DialogContent canClose={!isOver}>
          <DialogTitle>
            {expired ? "הזמן נגמר" : isOver ? "הבחינה נסגרה" : "להגיש את הבחינה?"}
          </DialogTitle>
          <DialogDescription>
            {isOver
              ? "הבחינה מוגשת עכשיו, עם כל מה שנשמר."
              : `${
                  done === required
                    ? "ענית על כל מה שנדרש."
                    : required - done === 1
                      ? "חסרה עוד תשובה אחת, ועליה לא יינתן ניקוד."
                      : `חסרות עוד ${required - done} תשובות, ועליהן לא יינתן ניקוד.`
                } אחרי ההגשה אי אפשר לחזור ולערוך.`}
          </DialogDescription>
          {error && (
            <Notice variant="error" role="alert" className="mt-4">
              {error}
            </Notice>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button disabled={isSubmitting || isOver} onClick={() => submit(false)}>
              {(isSubmitting || isOver) && <LoaderCircle className="animate-spin" aria-hidden />}
              הגשה
            </Button>
            {!isOver && (
              <DialogClose asChild>
                <Button variant="secondary">חזרה לבחינה</Button>
              </DialogClose>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={leaveOpen && !isOver} onOpenChange={setLeaveOpen}>
        <DialogContent>
          <DialogTitle>לצאת בלי להגיש?</DialogTitle>
          <DialogDescription>
            {state === "offline"
              ? "אין עכשיו חיבור לשרת. מה שלא נשמר בו נשאר רק במכשיר הזה, ויישלח בכניסה הבאה לבחינה."
              : "התשובות שלך נשמרות, ואפשר להמשיך אחר כך מאותו מקום."}
            {exam.deadlineAt && " השעון ממשיך לרוץ גם אחרי היציאה."}
          </DialogDescription>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <DialogClose asChild>
              <Button>להישאר בבחינה</Button>
            </DialogClose>
            <Button asChild variant="secondary">
              <Link href={routes.simulator}>יציאה</Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const {
    icon: Icon,
    text,
    className,
  } = {
    saved: { icon: CloudCheck, text: "נשמר", className: "text-muted-foreground" },
    saving: { icon: LoaderCircle, text: "שומר", className: "text-muted-foreground" },
    offline: { icon: CloudOff, text: "אין חיבור", className: "text-destructive" },
    closed: { icon: CircleAlert, text: "הבחינה נסגרה", className: "text-destructive" },
  }[state];
  return (
    <span
      role="status"
      className={cn("inline-flex items-center gap-1.5 text-sm whitespace-nowrap", className)}
    >
      <Icon className={cn("size-4", state === "saving" && "animate-spin")} aria-hidden />
      {text}
    </span>
  );
}

function QuestionButton({
  question,
  isAnswered,
  isFlagged,
  onClick,
}: {
  question: WrittenExamQuestion;
  isAnswered: boolean;
  isFlagged: boolean;
  onClick: () => void;
}) {
  const status = [isAnswered ? "נענתה" : "לא נענתה", isFlagged && "סומנה לחזרה"]
    .filter(Boolean)
    .join(", ");
  return (
    <button
      type="button"
      aria-label={`שאלה ${question.number}, ${status}`}
      onClick={onClick}
      className={cn(
        "grid size-11 place-items-center rounded-sm text-sm font-semibold tabular-nums transition-colors",
        isAnswered ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-track",
        isFlagged && "ring-2 ring-warning",
        isFlagged && !isAnswered && "bg-warning-soft text-warning",
      )}
    >
      {question.number}
    </button>
  );
}

export function Passage({ text }: { text: string }) {
  return (
    <blockquote className="rounded-lg bg-secondary p-5 text-[1.0625rem] leading-loose">
      <p className="text-sm font-semibold text-muted-foreground">קטע שנכתב לתרגול</p>
      {text.split("\n").map(
        (paragraph, index) =>
          paragraph.trim() && (
            <p key={index} className="mt-2">
              {paragraph}
            </p>
          ),
      )}
    </blockquote>
  );
}

function QuestionCard({
  question,
  answer,
  showPassage,
  disabled,
  onChange,
}: {
  question: WrittenExamQuestion;
  answer: WrittenExamAnswer | undefined;
  showPassage: boolean;
  disabled: boolean;
  onChange: (value: Partial<WrittenExamAnswer>) => void;
}) {
  const isFlagged = answer?.isFlagged ?? false;
  const promptId = `${question.id}-prompt`;
  return (
    <Card id={question.id} className="scroll-mt-[calc(5.5rem+env(safe-area-inset-top))] p-5 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          שאלה {question.number}, {question.points} נקודות
        </p>
        <Button
          variant="ghost"
          size="icon"
          disabled={disabled}
          aria-pressed={isFlagged}
          aria-label={`סימון שאלה ${question.number} לחזרה`}
          className={cn("-me-2 -mt-2", isFlagged ? "text-warning" : "text-muted-foreground")}
          onClick={() => onChange({ isFlagged: !isFlagged })}
        >
          <Flag className={cn("size-5!", isFlagged && "fill-current")} aria-hidden />
        </Button>
      </div>
      {showPassage && question.passage && (
        <div className="mt-2 mb-5">
          <Passage text={question.passage} />
        </div>
      )}
      <h3
        id={promptId}
        className="mt-1 text-lg leading-relaxed font-semibold text-pretty whitespace-pre-line"
      >
        {question.prompt}
      </h3>
      {question.type === "open" ? (
        <Textarea
          aria-labelledby={promptId}
          value={answer?.text ?? ""}
          maxLength={MAX_ANSWER_LENGTH}
          disabled={disabled}
          onChange={(event) => onChange({ text: event.target.value })}
          placeholder="התשובה שלך"
          className="mt-4 field-sizing-content min-h-40"
        />
      ) : (
        <fieldset className="mt-4" disabled={disabled} aria-labelledby={promptId}>
          <ul className="space-y-2.5">
            {question.options.map((option, index) => {
              const isSelected = answer?.selected === index;
              return (
                <li key={option}>
                  <label
                    className={cn(
                      "flex min-h-13 cursor-pointer items-center gap-3.5 rounded-lg border px-4 py-2.5 leading-snug transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                      isSelected ? "border-primary bg-primary-soft" : "hover:bg-accent",
                    )}
                  >
                    <input
                      type="radio"
                      name={question.id}
                      checked={isSelected}
                      onChange={() => onChange({ selected: index })}
                      className="sr-only"
                    />
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-sm text-sm font-semibold",
                        isSelected ? "bg-primary text-primary-foreground" : "bg-secondary",
                      )}
                    >
                      {optionLetters[index]}
                    </span>
                    {option}
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}
    </Card>
  );
}
