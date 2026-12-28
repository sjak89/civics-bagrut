import { BookOpen, Check, ChevronDown, ChevronLeft, CircleDashed, X } from "lucide-react";

import { ProgressRing } from "@/components/charts/progress-ring";
import Link from "@/components/shared/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { dimensionLabels, skillLabels } from "@/features/oral-exam/modes";
import { countLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  ExamDimension,
  OralExamEvaluation,
  OralExamReport,
  OralExamResult,
  OralExamTurn,
} from "@/types/domain";

const tone = (score: number) => (score >= 80 ? "success" : score >= 60 ? "warning" : "destructive");
const barColors = { success: "bg-success", warning: "bg-warning", destructive: "bg-destructive" };

export function ExamReport({
  report,
  results,
}: {
  report: OralExamReport;
  results: OralExamResult[];
}) {
  const scored = results.filter((result) => result.evaluation);
  const intro = results.find((result) => !result.evaluation);
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card className="flex flex-col items-center p-6 text-center">
          <ProgressRing value={report.score} label="ציון הבחינה" indicatorClassName="stroke-ai">
            <span className="text-4xl font-bold tabular-nums">{report.score}</span>
            <span className="block text-sm text-muted-foreground">מתוך 100</span>
          </ProgressRing>
          <p className="mt-5 leading-relaxed">{report.summary}</p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            הערכה של AI לפי {countLabel(report.questionCount, "שאלה אחת", "שאלות")}, לצורך תרגול
            בלבד. זה לא ציון רשמי של משרד החינוך.
          </p>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>ציון לפי תחום</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-4">
              {(Object.keys(dimensionLabels) as ExamDimension[]).map((id) => {
                const value = report.categories[id];
                return (
                  <div key={id}>
                    <div className="flex justify-between gap-4">
                      <dt>{dimensionLabels[id]}</dt>
                      <dd className="font-semibold tabular-nums">
                        {value ?? (
                          <span className="font-normal text-muted-foreground">לא נבדק</span>
                        )}
                      </dd>
                    </div>
                    {value !== undefined && (
                      <Progress
                        value={value}
                        label={dimensionLabels[id]}
                        className="mt-1.5"
                        indicatorClassName={barColors[tone(value)]}
                      />
                    )}
                  </div>
                );
              })}
            </dl>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <PointsCard title="נקודות חזקות" items={report.strengths} empty="לא בלטו הפעם." />
        <PointsCard title="נקודות לשיפור" items={report.weaknesses} empty="לא בלטו הפעם." />
        <PointsCard title="איך לענות טוב יותר" items={report.recommendations} />
        <PointsCard title="תרגול מומלץ" items={report.practice} />
      </div>

      {report.lessons.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>שיעורים שכדאי לחזור עליהם</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {report.lessons.map((lesson) => (
                <li key={lesson.id}>
                  <Link
                    href={routes.lesson(lesson.chapterId, lesson.id)}
                    className="flex min-h-12 items-center gap-3 py-2 transition-colors hover:text-primary"
                  >
                    <BookOpen className="size-5 shrink-0 text-primary" aria-hidden />
                    <span className="flex-1">{lesson.title}</span>
                    <ChevronLeft className="size-5 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">שאלה אחרי שאלה</h2>
        {scored.map((result, index) => (
          <ResultCard key={result.position} result={result} number={index + 1} />
        ))}
        {intro && intro.turns.length > 0 && (
          <Card className="p-5 sm:p-6">
            <Transcript title="תמלול הפתיחה, שאין לה ציון" turns={intro.turns} />
          </Card>
        )}
      </section>
    </>
  );
}

function PointsCard({ title, items, empty }: { title: string; items: string[]; empty?: string }) {
  if (items.length === 0 && !empty) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-muted-foreground">{empty}</p>
        ) : (
          <ul className="list-disc space-y-2 ps-5 leading-relaxed marker:text-ai">
            {items.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function ResultCard({ result, number }: { result: OralExamResult; number: number }) {
  const evaluation = result.evaluation!;
  return (
    <Card className="p-5 sm:p-6">
      <article aria-label={`שאלה ${number}`} className="space-y-5">
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">
              שאלה {number} · {skillLabels[result.skill]} · {result.topic}
            </p>
            <h3 className="mt-1 text-lg leading-relaxed font-semibold whitespace-pre-line">
              {result.prompt}
            </h3>
          </div>
          <Badge variant={tone(evaluation.score)} className="px-3 py-1.5 text-base tabular-nums">
            <span className="sr-only">ציון</span>
            {evaluation.score}
          </Badge>
        </header>
        <Part title="התשובה שלך">
          <p className="rounded-md bg-secondary p-3.5 leading-relaxed whitespace-pre-line">
            {result.answer || "לא נשמעה תשובה."}
          </p>
        </Part>
        <Part title="הערכה">
          <p className="leading-relaxed">{evaluation.feedback}</p>
          <Criteria evaluation={evaluation} />
        </Part>
        {evaluation.mistakes.length > 0 && (
          <Part title="טעויות">
            <ul className="space-y-2">
              {evaluation.mistakes.map((mistake, index) => (
                <li key={index} className="leading-relaxed">
                  <q className="text-destructive">{mistake.quote}</q> {mistake.correction}
                </li>
              ))}
            </ul>
          </Part>
        )}
        {evaluation.missing.length > 0 && (
          <Part title="מה היה חסר">
            <List items={evaluation.missing} />
          </Part>
        )}
        <Part title="תשובה מלאה לדוגמה">
          <p className="rounded-md bg-success-soft p-3.5 leading-relaxed">
            {evaluation.correctAnswer}
          </p>
        </Part>
        {evaluation.improvements.length > 0 && (
          <Part title="איך לשפר">
            <List items={evaluation.improvements} />
          </Part>
        )}
        <Transcript title="התמלול המלא" turns={result.turns} />
      </article>
    </Card>
  );
}

const levels = {
  full: { label: "הופיע", icon: Check, className: "text-success" },
  partial: { label: "הופיע חלקית", icon: CircleDashed, className: "text-warning" },
  none: { label: "לא הופיע", icon: X, className: "text-destructive" },
};

function Criteria({ evaluation }: { evaluation: OralExamEvaluation }) {
  return (
    <ul className="mt-3 space-y-2.5">
      {evaluation.criteria.map((criterion, index) => {
        const { label, icon: Icon, className } = levels[criterion.met];
        return (
          <li key={index} className="flex gap-2.5 leading-relaxed">
            <Icon className={cn("mt-1 size-[1.125rem] shrink-0", className)} aria-label={label} />
            <span>
              {criterion.text}
              {criterion.note && (
                <span className="block text-sm text-muted-foreground">{criterion.note}</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="mb-1.5 text-sm font-semibold text-muted-foreground">{title}</h4>
      {children}
    </div>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 ps-5 leading-relaxed">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

function Transcript({ title, turns }: { title: string; turns: OralExamTurn[] }) {
  return (
    <details className="group">
      <summary className="flex min-h-10 w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
        {title}
      </summary>
      <ol className="mt-2 space-y-2.5 border-s-2 ps-4">
        {turns.map((turn) => (
          <li key={turn.key} className="leading-relaxed">
            <span
              className={cn(
                "text-sm font-semibold",
                turn.role === "examiner" ? "text-ai" : "text-muted-foreground",
              )}
            >
              {turn.role === "examiner" ? "הבוחן: " : "התשובה: "}
            </span>
            {turn.text}
          </li>
        ))}
      </ol>
    </details>
  );
}
