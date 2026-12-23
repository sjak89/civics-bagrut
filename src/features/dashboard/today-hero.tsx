import { ArrowLeft, Clock } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/navigation";
import { formatDuration } from "@/lib/format";
import type { NextLesson, StudyPlan } from "@/types/domain";

import { TodayPlan } from "./today-plan";

/** The one dark surface in the app: it answers "what do I do now?". */
export function TodayHero({ next, plan }: { next: NextLesson; plan: StudyPlan }) {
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
        <TodayPlan plan={plan} />
      </div>
    </section>
  );
}
