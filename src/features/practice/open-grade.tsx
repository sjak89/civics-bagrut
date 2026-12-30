import { Check, CircleDashed, Minus, X } from "lucide-react";
import * as React from "react";

import { ProgressRing } from "@/components/charts/progress-ring";
import { Progress } from "@/components/ui/progress";
import { dimensionNames } from "@/features/practice/modes";
import { cn } from "@/lib/utils";
import type {
  CriterionLevel,
  CriterionResult,
  OpenGrade,
  RubricCriterion,
  RubricDimension,
} from "@/types/domain";

/** The six things that every open answer is judged by. */
const DIMENSIONS: RubricDimension[] = [
  "accuracy",
  "understanding",
  "terminology",
  "completeness",
  "application",
  "relevance",
];

const levels: Record<CriterionLevel, { label: string; icon: typeof Check; className: string }> = {
  full: { label: "מלא", icon: Check, className: "bg-success-soft text-success" },
  partial: { label: "חלקי", icon: Minus, className: "bg-warning-soft text-warning" },
  none: { label: "חסר", icon: X, className: "bg-destructive-soft text-destructive" },
};

const toneOf = (score: number) =>
  score >= 85 ? "stroke-success" : score >= 55 ? "stroke-primary" : "stroke-destructive";

/** The full feedback on an open answer. */
export function OpenGradeView({
  grade,
  rubric,
  modelAnswer,
}: {
  grade: OpenGrade;
  rubric: RubricCriterion[];
  modelAnswer: string;
}) {
  const results = grade.criteria.map((result, index) => ({ ...result, criterion: rubric[index] }));
  const correct = results.filter((result) => result.met !== "none");
  const missing = results.filter((result) => result.met !== "full");
  return (
    <div className="animate-in space-y-7 duration-300 fade-in-0 slide-in-from-bottom-2">
      <div className="flex flex-col items-center gap-5 rounded-xl bg-secondary p-5 text-center sm:flex-row sm:text-start">
        <ProgressRing
          value={grade.score}
          label="הציון"
          size={112}
          stroke={10}
          trackClassName="stroke-card"
          indicatorClassName={toneOf(grade.score)}
        >
          <span className="text-3xl font-bold">{grade.score}</span>
        </ProgressRing>
        <p className="leading-relaxed">{grade.feedback}</p>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-3.5 sm:grid-cols-2">
        {DIMENSIONS.map((dimension) => {
          const value = grade.dimensions[dimension];
          return (
            <div key={dimension}>
              <p className="mb-1.5 flex justify-between text-sm">
                <span>{dimensionNames[dimension]}</span>
                <span className="font-semibold">{value ?? "לא נדרש"}</span>
              </p>
              <Progress value={value ?? 0} label={dimensionNames[dimension]} />
            </div>
          );
        })}
      </div>

      {correct.length > 0 && (
        <Part title="מה נכון בתשובה">
          <ul className="space-y-3">
            {correct.map((result) => (
              <Criterion key={result.criterion.text} {...result} showEvidence />
            ))}
          </ul>
        </Part>
      )}
      {missing.length > 0 && (
        <Part title="מה חסר">
          <ul className="space-y-3">
            {missing.map((result) => (
              <Criterion key={result.criterion.text} {...result} />
            ))}
          </ul>
        </Part>
      )}
      {(grade.mistakes.length > 0 || grade.irrelevant.length > 0) && (
        <Part title="מה לא נכון או לא קשור">
          <ul className="space-y-3">
            {grade.mistakes.map((mistake) => (
              <li key={mistake.quote} className="rounded-lg border p-4 leading-relaxed">
                <p className="text-destructive">״{mistake.quote}״</p>
                <p className="mt-1">{mistake.correction}</p>
              </li>
            ))}
            {grade.irrelevant.map((quote) => (
              <li key={quote} className="flex gap-3 rounded-lg border p-4 leading-relaxed">
                <CircleDashed className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <p>
                  ״{quote}״
                  <span className="block text-sm text-muted-foreground">
                    לא עונה על השאלה, ולכן לא נתן נקודות.
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </Part>
      )}
      {grade.improvements.length > 0 && (
        <Part title="איך לשפר">
          <ul className="list-disc space-y-1.5 ps-5 leading-relaxed marker:text-primary">
            {grade.improvements.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </Part>
      )}
      <Part title="תשובה לדוגמה">
        <p className="rounded-lg bg-primary-soft p-4 leading-relaxed whitespace-pre-line sm:p-5">
          {modelAnswer}
        </p>
      </Part>
    </div>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Criterion({
  met,
  evidence,
  note,
  criterion,
  showEvidence,
}: CriterionResult & { criterion: RubricCriterion; showEvidence?: boolean }) {
  const { label, icon: Icon, className } = levels[met];
  return (
    <li className="flex gap-3 rounded-lg border p-4 leading-relaxed">
      <span
        role="img"
        aria-label={label}
        className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", className)}
      >
        <Icon className="size-3.5" strokeWidth={3} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="font-medium">{criterion.text}</p>
        {showEvidence ? (
          <p className="mt-1 text-[0.9375rem] text-muted-foreground">כתבת: ״{evidence}״</p>
        ) : (
          note && <p className="mt-1 text-[0.9375rem] text-muted-foreground">{note}</p>
        )}
      </div>
    </li>
  );
}
