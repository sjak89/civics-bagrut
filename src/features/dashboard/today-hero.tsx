import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  Clock,
  Layers,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/navigation";
import { formatDuration } from "@/lib/format";
import type { NextLesson, PlanStep, PlanStepKind } from "@/types/domain";

const stepIcons: Record<PlanStepKind, LucideIcon> = {
  lesson: BookOpen,
  practice: PencilLine,
  flashcards: Layers,
};

/** The one dark surface in the app: it answers "what do I do now?". */
export function TodayHero({ next, plan }: { next: NextLesson; plan: PlanStep[] }) {
  const totalMinutes = plan.reduce((sum, step) => sum + step.minutes, 0);
  return (
    <section
      aria-labelledby="today-title"
      className="relative isolate overflow-hidden rounded-2xl bg-navy text-white shadow-lift"
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_0%_110%,rgb(109_79_214/0.42),transparent_65%),radial-gradient(48rem_26rem_at_60%_-30%,rgb(36_87_230/0.5),transparent_65%)]"
      />
      <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12 lg:p-10">
        <div className="flex flex-col items-start">
          <h2 id="today-title" className="text-3xl font-bold tracking-tight sm:text-4xl">
            מה לומדים היום?
          </h2>
          <Badge variant="inverse" className="mt-6">
            השיעור המומלץ הבא
          </Badge>
          <p className="mt-3 text-xl leading-snug font-semibold sm:text-2xl">{next.lesson.title}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-white/75">
            <span>{next.chapterTitle}</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden />
              {formatDuration(next.lesson.minutes)}
            </span>
          </p>
          <Button asChild variant="inverse" size="lg" className="mt-7 w-full sm:w-auto lg:mt-auto">
            <Link href={routes.lesson(next.chapterId, next.lesson.id)}>
              {next.lesson.position > 0 ? "המשך השיעור" : "מעבר לשיעור"}
              <ArrowLeft aria-hidden />
            </Link>
          </Button>
        </div>
        <div>
          <p className="mb-3 flex items-baseline justify-between text-sm text-white/75">
            <span>התוכנית להיום</span>
            <span>{formatDuration(totalMinutes)}</span>
          </p>
          <ol className="space-y-2">
            {plan.map((step) => {
              const Icon = stepIcons[step.kind];
              return (
                <li key={step.id}>
                  <Link
                    href={step.href}
                    className="flex min-h-16 items-center gap-3.5 rounded-lg bg-white/8 px-4 py-3 transition-colors duration-200 hover:bg-white/14 focus-visible:outline-white"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-md bg-white/10">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block leading-snug font-medium">{step.title}</span>
                      <span className="text-sm text-white/70">{formatDuration(step.minutes)}</span>
                    </span>
                    <ChevronLeft className="size-5 shrink-0 text-white/60" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
