import { Gavel, Landmark, Play, Scale, Vote, type LucideIcon } from "lucide-react";

import { Morph } from "@/components/layout/page-motion";
import Link from "@/components/shared/link";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/navigation";
import { Character } from "@/features/learn/live/character";
import { chapterHue } from "@/lib/chapter-hue";
import type { NextLesson, StudyPlan } from "@/types/domain";

import { Tilt } from "./tilt";
import { TodayPlan } from "./today-plan";

/** What floats around the teacher, each at its own pace and depth. */
const things: { icon: LucideIcon; className: string; delay: string }[] = [
  { icon: Scale, className: "start-[7%] top-[9%] size-16 rotate-6", delay: "0s" },
  { icon: Vote, className: "end-[7%] top-[14%] size-14 -rotate-6", delay: "-2.4s" },
  {
    icon: Landmark,
    className: "start-[13%] top-[36%] size-12 -rotate-12 max-sm:hidden",
    delay: "-4.1s",
  },
  { icon: Gavel, className: "end-[14%] top-[39%] size-12 rotate-12 max-sm:hidden", delay: "-5.6s" },
];

/** Answers "what do I do now?": one lesson to watch, and the short plan of the day beside it. */
export function TodayHero({ next, plan }: { next: NextLesson; plan: StudyPlan }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-5">
      <Tilt>
        <Morph name={`film-${next.lesson.id}`}>
          <section
            aria-labelledby="today-title"
            style={chapterHue(next.chapterId)}
            className="relative isolate flex h-full min-h-[24.5rem] flex-col justify-end overflow-hidden rounded-2xl p-5 text-white shadow-lift poster sm:min-h-[31rem] sm:p-8"
          >
            <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[60%] sm:h-[64%]">
              <div className="absolute inset-x-0 -bottom-6 mx-auto size-80 max-w-full rounded-full bg-[radial-gradient(closest-side,rgb(255_255_255/0.42),transparent)]" />
              {things.map(({ icon: Icon, className, delay }) => (
                <span key={delay} className={`absolute ${className}`}>
                  <span
                    style={{ animationDelay: delay }}
                    className="grid size-full float place-items-center rounded-[32%] bg-white/15 shadow-lift ring-1 ring-white/25"
                  >
                    <Icon className="size-1/2" strokeWidth={1.75} />
                  </span>
                </span>
              ))}
              <Character
                look="teacher"
                mood="happy"
                isActive
                className="absolute inset-x-0 bottom-0 mx-auto h-[88%]"
              />
            </div>
            <div
              aria-hidden
              className="absolute inset-0 -z-10 bg-linear-to-t from-black/75 from-15% via-black/35 via-45% to-transparent to-65%"
            />
            <h2 id="today-title" className="text-[0.9375rem] font-medium text-white/85">
              השיעור הבא שלך
            </h2>
            <p className="mt-1 text-[1.75rem] leading-[1.12] font-bold tracking-tight sm:text-4xl">
              {next.lesson.title}
            </p>
            <p className="mt-1.5 text-white/85">{next.chapterTitle}</p>
            <Button
              asChild
              variant="inverse"
              size="lg"
              className="mt-4 h-13 w-full rounded-full text-lg font-semibold sm:w-fit sm:px-10"
            >
              <Link href={routes.lesson(next.chapterId, next.lesson.id)} prefetch>
                <Play className="fill-current" aria-hidden />
                {next.lesson.position > 0 ? "המשך השיעור" : "מעבר לשיעור"}
              </Link>
            </Button>
          </section>
        </Morph>
      </Tilt>
      <TodayPlan plan={plan} />
    </div>
  );
}
