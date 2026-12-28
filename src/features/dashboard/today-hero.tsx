import { Play } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { routes } from "@/config/navigation";
import type { NextLesson, StudyPlan } from "@/types/domain";

import { TodayPlan } from "./today-plan";

/** Answers "what do I do now?": one lesson to watch, and the short plan of the day beside it. */
export function TodayHero({ next, plan }: { next: NextLesson; plan: StudyPlan }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
      <section
        aria-labelledby="today-title"
        className="relative isolate flex min-h-64 flex-col justify-end overflow-hidden rounded-2xl bg-navy p-6 text-white shadow-lift sm:p-8"
      >
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(34rem_22rem_at_0%_0%,rgb(109_79_214/0.6),transparent_70%),radial-gradient(34rem_22rem_at_100%_10%,rgb(0_102_204/0.7),transparent_70%)]"
        />
        <h2 id="today-title" className="text-[0.9375rem] font-medium text-white/80">
          השיעור הבא שלך
        </h2>
        <p className="mt-1 text-2xl leading-tight font-bold tracking-tight sm:text-3xl">
          {next.lesson.title}
        </p>
        <p className="mt-1.5 text-white/80">{next.chapterTitle}</p>
        <Button asChild variant="inverse" size="lg" className="mt-6 w-full sm:w-fit">
          <Link href={routes.lesson(next.chapterId, next.lesson.id)}>
            <Play className="fill-current" aria-hidden />
            {next.lesson.position > 0 ? "המשך השיעור" : "מעבר לשיעור"}
          </Link>
        </Button>
      </section>
      <TodayPlan plan={plan} />
    </div>
  );
}
