import { BookOpen, Check, ChevronDown, ChevronLeft, CircleDashed, X } from "lucide-react";

import { ProgressRing } from "@/components/charts/progress-ring";
import Link from "@/components/shared/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { dimensionLabels, skillLabels } from "@/features/oral-exam/modes";
import { AnswerSteps } from "@/features/oral-exam/answer-steps";
import { splitQuestion } from "@/features/oral-exam/question-text";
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

const GOOD = 80;
/** Below this an answer still has something to learn from. */
const COMPLETE = 90;
const MAX_FIXES = 3;

/** What to study: the lessons of the weaker answers, and what exactly was missing in them. */
function toStudy(results: OralExamResult[]) {
  const weak = results.filter((result) => result.evaluation!.score < COMPLETE);
  const groups = Map.groupBy(weak, (result) => result.lesson?.id ?? result.topic);
  return [...groups.values()]
    .map((group) => ({
      lesson: group[0].lesson,
      topics: [...new Set(group.map((result) => result.topic))],
      score: Math.round(
        group.reduce((sum, result) => sum + result.evaluation!.score, 0) / group.length,
      ),
      missing: [...new Set(group.flatMap((result) => result.evaluation!.missing))].slice(
        0,
        MAX_FIXES,
      ),
    }))
    .sort((a, b) => a.score - b.score);
}

export function ExamReport({
  report,
  results,
}: {
  report: OralExamReport;
  results: OralExamResult[];
}) {
  const scored = results.filter((result) => result.evaluation);
  const intro = results.find((result) => !result.evaluation);
  const study = toStudy(scored);
  const good = scored.filter((result) => result.evaluation!.score >= GOOD).length;
  const helped = scored.filter((result) => result.helped).length;
  return (
    <>
      <Card className="flex flex-col items-center gap-6 p-6 text-center sm:flex-row sm:p-8 sm:text-start">
        <ProgressRing value={report.score} label="ציון הבחינה" indicatorClassName="stroke-ai">
          <span className="text-4xl font-bold tabular-nums">{report.score}</span>
          <span className="block text-sm text-muted-foreground">מתוך 100</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-semibold">
            {good} מתוך {countLabel(scored.length, "תשובה אחת", "תשובות")} היו טובות
          </p>
          {helped > 0 && report.score > 0 && (
            <p className="mt-1 text-muted-foreground">
              {helped === 1 ? "תשובה אחת ניתנה" : `${helped} תשובות ניתנו`} אחרי הסבר, ולכן הציון
              עשוי להיות גבוה מהידע שלך.
            </p>
          )}
          <p className="mt-3 leading-relaxed">{report.summary}</p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            הערכה של AI, לצורך תרגול בלבד. זה לא ציון רשמי של משרד החינוך.
          </p>
        </div>
      </Card>

      <section aria-labelledby="study-title" className="space-y-4">
        <div>
          <h2 id="study-title" className="text-xl font-semibold">
            מה ללמוד עכשיו
          </h2>
          <p className="mt-1 text-muted-foreground">
            {study.length === 0
              ? "כל התשובות היו מלאות. אפשר לעבור לבחינה ארוכה יותר."
              : "לפי הסדר, מהנושא שהכי כדאי לחזק. בכל נושא כתוב מה בדיוק היה חסר."}
          </p>
        </div>
        {study.length > 0 && (
          <ol className="space-y-3">
            {study.map((item, index) => (
              <li key={item.lesson?.id ?? item.topics[0]}>
                <Card className="flex gap-4 p-5">
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ai-soft font-semibold text-ai"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-semibold">
                        {item.lesson?.title ?? item.topics.join(", ")}
                      </h3>
                      <Badge variant={tone(item.score)} className="tabular-nums">
                        <span className="sr-only">ציון</span>
                        {item.score}
                      </Badge>
                    </div>
                    {item.missing.length > 0 && (
                      <>
                        <p className="mt-2 text-sm font-semibold text-muted-foreground">
                          מה היה חסר בתשובות
                        </p>
                        <List items={item.missing} />
                      </>
                    )}
                    {item.lesson && (
                      <Link
                        href={routes.lesson(item.lesson.chapterId, item.lesson.id)}
                        className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline"
                      >
                        <BookOpen className="size-5" aria-hidden />
                        לשיעור
                        <ChevronLeft className="size-4" aria-hidden />
                      </Link>
                    )}
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="improve-title" className="space-y-3">
        <h2 id="improve-title" className="text-xl font-semibold">
          איך לשפר
        </h2>
        <Card className="divide-y px-5 sm:px-6">
          <Fold title="נקודות לשיפור" isOpen>
            <Points items={report.weaknesses} empty="לא בלטו הפעם." />
          </Fold>
          {report.recommendations.length > 0 && (
            <Fold title="איך לענות טוב יותר">
              <List items={report.recommendations} />
            </Fold>
          )}
          {report.practice.length > 0 && (
            <Fold title="תרגול מומלץ">
              <List items={report.practice} />
            </Fold>
          )}
          <Fold title="נקודות חזקות">
            <Points items={report.strengths} empty="לא בלטו הפעם." />
          </Fold>
          <Fold title="ציון לפי תחום">
            <Categories categories={report.categories} />
          </Fold>
        </Card>
      </section>

      <section aria-labelledby="questions-title" className="space-y-3">
        <div>
          <h2 id="questions-title" className="text-xl font-semibold">
            שאלה אחרי שאלה
          </h2>
          <p className="mt-1 text-muted-foreground">
            לחיצה על שאלה פותחת את התשובה שלך, המחוון והתשובה המלאה.
          </p>
        </div>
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

function Categories({ categories }: { categories: OralExamReport["categories"] }) {
  return (
    <dl className="space-y-4">
      {(Object.keys(dimensionLabels) as ExamDimension[]).map((id) => {
        const value = categories[id];
        return (
          <div key={id}>
            <div className="flex justify-between gap-4">
              <dt>{dimensionLabels[id]}</dt>
              <dd className="font-semibold tabular-nums">
                {value ?? <span className="font-normal text-muted-foreground">לא נבדק</span>}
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
  );
}

function Fold({
  title,
  isOpen,
  children,
}: {
  title: string;
  isOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details className="group" open={isOpen}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          className="size-5 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

const Points = ({ items, empty }: { items: string[]; empty: string }) =>
  items.length === 0 ? <p className="text-muted-foreground">{empty}</p> : <List items={items} />;

function ResultCard({ result, number }: { result: OralExamResult; number: number }) {
  const evaluation = result.evaluation!;
  const { passage, question } = splitQuestion(result.prompt);
  return (
    <Card>
      <article aria-label={`שאלה ${number}`}>
        <details className="group/question">
          <summary className="flex cursor-pointer list-none items-start gap-3 p-5 sm:px-6 [&::-webkit-details-marker]:hidden">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">
                שאלה {number} · {result.topic}
                {result.helped && " · אחרי הסבר"}
              </p>
              <h3 className="mt-1 line-clamp-2 leading-relaxed font-semibold group-open/question:line-clamp-none">
                {question}
              </h3>
            </div>
            <Badge variant={tone(evaluation.score)} className="px-3 py-1.5 text-base tabular-nums">
              <span className="sr-only">ציון</span>
              {evaluation.score}
            </Badge>
            <ChevronDown
              className="mt-1.5 size-5 shrink-0 text-muted-foreground transition-transform group-open/question:rotate-180"
              aria-hidden
            />
          </summary>
          <div className="space-y-5 border-t p-5 sm:px-6">
            <p className="text-sm text-muted-foreground">
              {skillLabels[result.skill]}
              {result.source && ` · מתוך בגרות ${result.source}`}
            </p>
            {passage && (
              <Part title="הקטע">
                <p className="leading-relaxed whitespace-pre-line">{passage}</p>
              </Part>
            )}
            <Part title="התשובה שלך">
              <p className="rounded-md bg-secondary p-3.5 leading-relaxed whitespace-pre-line">
                {result.answer || "לא נשמעה תשובה."}
              </p>
            </Part>
            <Part title="הנקודות לפי המחוון">
              <Criteria evaluation={evaluation} />
            </Part>
            <Part title="הערכה">
              <p className="leading-relaxed">{evaluation.feedback}</p>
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
            <Part title="תשובה מלאה לדוגמה">
              <div className="rounded-md bg-success-soft p-3.5">
                <AnswerSteps answer={evaluation.correctAnswer} />
              </div>
            </Part>
            {evaluation.improvements.length > 0 && (
              <Part title="איך לשפר">
                <List items={evaluation.improvements} />
              </Part>
            )}
            <Transcript title="התמלול המלא" turns={result.turns} />
          </div>
        </details>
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
    <ul className="space-y-2.5">
      {evaluation.criteria.map((criterion, index) => {
        const { label, icon: Icon, className } = levels[criterion.met];
        return (
          <li key={index} className="flex gap-2.5 leading-relaxed">
            <Icon className={cn("mt-1 size-[1.125rem] shrink-0", className)} aria-label={label} />
            <span className="min-w-0 flex-1">
              {criterion.text}
              {criterion.points !== undefined && (
                <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                  {" "}
                  ({earned(criterion)} מתוך {criterion.points})
                </span>
              )}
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

const earned = ({ met, points = 0 }: OralExamEvaluation["criteria"][number]) =>
  Math.round(points * { full: 1, partial: 0.5, none: 0 }[met]);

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
      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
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
