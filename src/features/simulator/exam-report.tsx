import { ArrowLeft, BookOpen, Check, CircleSlash, Minus, X } from "lucide-react";

import { ProgressRing } from "@/components/charts/progress-ring";
import Link from "@/components/shared/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { SourceLink } from "@/features/materials/source-link";
import { formatDate, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { GradedExamQuestion, WrittenExamCriterion, WrittenExamReport } from "@/types/domain";

const optionLetters = ["א", "ב", "ג", "ד", "ה", "ו"];
/** 8.5 and not 8.50. */
const points = (value: number) => String(Math.round(value * 100) / 100);

export function ExamReport({ report }: { report: WrittenExamReport }) {
  const { exam, parts, questions, review, minutesUsed } = report;
  return (
    <div className="space-y-8">
      <Card className="grid grid-cols-1 gap-7 p-6 sm:p-8 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-12">
        <div className="flex flex-col items-center gap-3">
          <ProgressRing value={exam.grade!} label="הציון">
            <span className="text-4xl font-bold tabular-nums">{exam.grade}</span>
            <span className="block text-sm text-muted-foreground">מתוך 100</span>
          </ProgressRing>
          <p className="text-center text-sm text-muted-foreground">
            {formatDate(exam.submittedAt!)}
            <br />
            {formatDuration(minutesUsed)} של כתיבה
          </p>
        </div>
        <ul className="space-y-4">
          {parts.map((part) => (
            <li key={part.title}>
              <div className="mb-1.5 flex justify-between gap-4">
                <span className="font-medium">{part.title}</span>
                <span className="tabular-nums">
                  {points(part.score)} מתוך {part.points}
                </span>
              </div>
              <Progress value={(part.score / part.points) * 100} label={part.title} />
            </li>
          ))}
        </ul>
      </Card>

      {review.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold">מה כדאי ללמוד שוב</h2>
          <Card className="mt-4 overflow-hidden">
            <ul className="divide-y">
              {review.map((topic) => {
                const content = (
                  <>
                    <BookOpen className="size-5 shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{topic.title}</span>
                      <span className="block text-sm text-muted-foreground">
                        ירדו {points(topic.lostPoints)} נקודות
                      </span>
                    </span>
                    {topic.lesson && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary">
                        לשיעור
                        <ArrowLeft className="size-4" aria-hidden />
                      </span>
                    )}
                  </>
                );
                const className = "flex min-h-16 items-center gap-4 px-5 py-3 sm:px-6";
                return (
                  <li key={topic.lesson?.id ?? topic.title}>
                    {topic.lesson ? (
                      <Link
                        href={routes.lesson(topic.lesson.chapterId, topic.lesson.id)}
                        className={cn(
                          className,
                          "transition-colors hover:bg-accent focus-visible:-outline-offset-2",
                        )}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className={className}>{content}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </section>
      )}

      {parts.map((part, index) => (
        <section key={part.title}>
          <h2 className="text-xl font-semibold">{part.title}</h2>
          <div className="mt-4 space-y-4">
            {questions
              .filter((question) => question.part === index)
              .map((question) => (
                <QuestionResult key={question.id} question={question} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function QuestionResult({ question }: { question: GradedExamQuestion }) {
  const { isCounted, isAnswered, score, feedback } = question;
  const share = score / question.points;
  // The grade is lower than the sum of the criteria when the answer as a whole has weaknesses.
  const deducted =
    (feedback?.criteria ?? []).reduce(
      (sum, criterion) => sum + criterion.points * results[criterion.met].share,
      0,
    ) - score;
  return (
    <Card id={`q${question.number}`} className="scroll-mt-24">
      <details className="group" open={isCounted && isAnswered && share < 1}>
        <summary className="block cursor-pointer list-none rounded-xl p-5 sm:px-6 [&::-webkit-details-marker]:hidden">
          <span className="flex items-start justify-between gap-4">
            <span className="min-w-0 text-sm text-muted-foreground">
              שאלה {question.number}, {question.topic}
            </span>
            {isCounted ? (
              <span className="-mt-1 shrink-0 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                <span
                  className={cn(
                    "text-xl font-bold text-foreground",
                    share >= 0.85 ? "text-success" : share < 0.55 && "text-destructive",
                  )}
                >
                  {points(score)}
                </span>{" "}
                מתוך {question.points}
              </span>
            ) : (
              <Badge className="-mt-0.5 shrink-0">
                <CircleSlash aria-hidden />
                לא נספרה
              </Badge>
            )}
          </span>
          <span className="mt-1.5 block leading-relaxed font-semibold whitespace-pre-line">
            {question.prompt}
          </span>
        </summary>
        <div className="space-y-6 border-t p-5 sm:p-6">
          {question.passage && (
            <Block title="הקטע">
              <p className="whitespace-pre-line">{question.passage}</p>
            </Block>
          )}
          {question.type === "multiple-choice" ? (
            <Options question={question} />
          ) : (
            <Block title="התשובה שלך">
              <p className={cn("whitespace-pre-line", !isAnswered && "text-muted-foreground")}>
                {isAnswered ? question.answer.text : "לא נכתבה תשובה."}
              </p>
            </Block>
          )}
          {!isCounted && isAnswered && (
            <p className="text-sm text-muted-foreground">
              ענית על יותר שאלות מהנדרש בפרק הזה, ולכן התשובה לא נבדקה ולא קיבלה ניקוד.
            </p>
          )}
          {feedback?.summary && (
            <Block title="משוב">
              <p>{feedback.summary}</p>
            </Block>
          )}
          {feedback && (
            <Block title="הניקוד לפי המחוון">
              <ul className="space-y-3.5">
                {feedback.criteria.map((criterion, index) => (
                  <Criterion key={index} criterion={criterion} />
                ))}
              </ul>
              {deducted >= 0.25 && (
                <p className="mt-3.5">
                  ירדו עוד {points(deducted)} נקודות על הדיוק, ההבנה, המינוח או המיקוד של התשובה.
                </p>
              )}
            </Block>
          )}
          {feedback && feedback.mistakes.length > 0 && (
            <Block title="מה לא מדויק">
              <ul className="space-y-3">
                {feedback.mistakes.map((mistake, index) => (
                  <li key={index}>
                    <p className="text-destructive">״{mistake.quote}״</p>
                    <p>{mistake.correction}</p>
                  </li>
                ))}
              </ul>
            </Block>
          )}
          {feedback && feedback.improvements.length > 0 && (
            <Block title="איך לשפר">
              <ul className="list-disc space-y-1 ps-5">
                {feedback.improvements.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            </Block>
          )}
          {question.explanation && (
            <Block title="הסבר">
              <p>{question.explanation}</p>
            </Block>
          )}
          {question.modelAnswer && (
            <Block title="תשובה לדוגמה">
              <p className="whitespace-pre-line">{question.modelAnswer}</p>
            </Block>
          )}
          {question.sources.length > 0 && (
            <Block title="איפה זה בחומרים שלך">
              <ul>
                {[
                  ...new Map(
                    question.sources.map((source) => [
                      `${source.documentId} ${source.page}`,
                      source,
                    ]),
                  ).values(),
                ].map((source) => (
                  <li key={source.factId}>
                    <SourceLink {...source} />
                  </li>
                ))}
              </ul>
            </Block>
          )}
        </div>
      </details>
    </Card>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="max-w-[70ch] leading-relaxed">
      <h3 className="mb-1.5 text-sm font-semibold text-muted-foreground">{title}</h3>
      {children}
    </div>
  );
}

const results = {
  full: { icon: Check, label: "מלא", className: "bg-success-soft text-success", share: 1 },
  partial: { icon: Minus, label: "חלקי", className: "bg-warning-soft text-warning", share: 0.5 },
  none: { icon: X, label: "חסר", className: "bg-destructive-soft text-destructive", share: 0 },
};

function Criterion({ criterion }: { criterion: WrittenExamCriterion }) {
  const { icon: Icon, label, className, share } = results[criterion.met];
  return (
    <li className="flex gap-3">
      <span
        className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", className)}
      >
        <Icon className="size-3.5" strokeWidth={2.5} aria-label={label} />
      </span>
      <div className="min-w-0 flex-1">
        <p>
          {criterion.text}{" "}
          <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
            ({points(criterion.points * share)} מתוך {points(criterion.points)})
          </span>
        </p>
        {criterion.note && <p className="text-muted-foreground">{criterion.note}</p>}
      </div>
    </li>
  );
}

function Options({ question }: { question: GradedExamQuestion }) {
  return (
    <ul className="max-w-[70ch] space-y-2">
      {question.options.map((option, index) => {
        const isRight = index === question.correctIndex;
        const isWrong = index === question.answer.selected && !isRight;
        return (
          <li
            key={option}
            className={cn(
              "flex min-h-12 items-center gap-3 rounded-md border px-4 py-2 leading-snug",
              isRight && "border-success bg-success-soft",
              isWrong && "border-destructive bg-destructive-soft",
            )}
          >
            <span className="font-semibold" aria-hidden>
              {optionLetters[index]}
            </span>
            <span className="flex-1">{option}</span>
            {isRight && <span className="text-sm font-medium text-success">התשובה הנכונה</span>}
            {isWrong && <span className="text-sm font-medium text-destructive">התשובה שלך</span>}
          </li>
        );
      })}
    </ul>
  );
}
