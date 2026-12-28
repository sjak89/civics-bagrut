import { Clock, MessageCircle, PencilLine, Star } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProgressRing } from "@/components/charts/progress-ring";
import { Morph } from "@/components/layout/page-motion";
import { BackLink } from "@/components/shared/back-link";
import { ChapterGlyph } from "@/components/shared/chapter-icon";
import { EmptyState } from "@/components/shared/empty-state";
import Link from "@/components/shared/link";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { LessonToggle } from "@/features/learn/lesson-toggle";
import { chapterHue } from "@/lib/chapter-hue";
import { countLabel, formatDuration, formatPercent } from "@/lib/format";
import { lessonPoints } from "@/lib/points";
import { chapterProgress, leftOfChapter, nextLessonOf, splitByMaterial } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { services } from "@/services";
import type { Lesson } from "@/types/domain";

export async function generateMetadata({
  params,
}: PageProps<"/learn/[chapterId]">): Promise<Metadata> {
  const chapter = await services.learning.getChapter((await params).chapterId);
  return { title: chapter?.title ?? "הפרק לא נמצא" };
}

export default async function ChapterPage({ params }: PageProps<"/learn/[chapterId]">) {
  const whole = await services.learning.getChapter((await params).chapterId);
  if (!whole) notFound();
  const { open, waiting } = splitByMaterial(whole);
  // Without any material the whole list is shown, so that the page is not empty.
  const hasMaterial = whole.lessons.some((lesson) => lesson.conceptCount > 0);
  const chapter = hasMaterial ? open : whole;
  const hidden = hasMaterial ? waiting : [];

  const progress = chapterProgress(chapter);
  const { completed, total, percent, status } = progress;
  const left = leftOfChapter(progress);
  const next = nextLessonOf(chapter);

  return (
    <div className="space-y-6">
      <BackLink href={routes.learn}>לכל הפרקים</BackLink>

      <Morph name={`chapter-${chapter.id}`}>
        <header
          data-still
          style={chapterHue(chapter.id)}
          className="relative isolate flex flex-col gap-5 overflow-hidden rounded-2xl p-5 pt-14 text-white shadow-lift poster sm:flex-row sm:items-end sm:justify-between sm:p-9 sm:pt-40"
        >
          <ChapterGlyph
            name={chapter.icon}
            className="absolute -end-10 -top-8 -z-10 size-64 -rotate-12 text-white/20 sm:size-80"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <StatusBadge status={status} onPoster />
              <p className="text-sm text-white/85">פרק {chapter.order}</p>
            </div>
            <h1 className="mt-2.5 text-[1.75rem] leading-[1.12] font-extrabold tracking-tight sm:text-5xl">
              {chapter.title}
            </h1>
            <p className="mt-2 max-w-[55ch] leading-relaxed text-white/85">{chapter.description}</p>
            <div className="mt-4 flex flex-wrap gap-2 sm:mt-6">
              <Button asChild variant="inverse" size="lg" className="rounded-full">
                <Link href={routes.practiceMode("mixed", chapter.id)}>
                  <PencilLine aria-hidden />
                  תרגול
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                className="rounded-full bg-white/20 text-white hover:bg-white/30"
              >
                <Link href={routes.tutor}>
                  <MessageCircle aria-hidden />
                  שאלה למורה
                </Link>
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:flex-col sm:gap-3 sm:text-center">
            <div className="shrink-0 max-sm:[zoom:0.62]">
              <ProgressRing
                value={percent}
                label="התקדמות בפרק"
                size={112}
                stroke={10}
                trackClassName="stroke-white/25"
                indicatorClassName="stroke-white"
              >
                <span className="text-2xl font-bold">{formatPercent(percent)}</span>
              </ProgressRing>
            </div>
            <p className="text-sm text-white/85">
              {completed} מתוך {countLabel(total, "שיעור אחד", "שיעורים")}
              {left && <strong className="block text-base font-semibold text-white">{left}</strong>}
              {chapter.mastery !== null && (
                <span className="block">
                  ציון ממוצע:{" "}
                  <strong className="font-semibold text-white">{chapter.mastery}</strong>
                </span>
              )}
            </p>
          </div>
        </header>
      </Morph>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">השיעורים בפרק</h2>
        {total === 0 && (
          <EmptyState title="עוד אין שיעורים בפרק" text="הם יופיעו כאן ברגע שיתווספו." />
        )}
        <Card className={cn("overflow-hidden", total === 0 && "hidden")}>
          <ol className="divide-y">
            {chapter.lessons.map((lesson, index) => {
              const isNext = !lesson.completed && lesson.id === next?.id;
              return (
                <li
                  key={lesson.id}
                  className={cn(
                    "flex flex-wrap items-center gap-4 px-4 py-2.5 sm:px-6 sm:py-4",
                    isNext && "bg-primary-soft/60",
                  )}
                >
                  <LessonToggle lesson={lesson} number={index + 1} isNext={isNext} />
                  <div className="min-w-0 flex-1">
                    <h3 className="leading-snug font-medium">
                      <Link
                        href={routes.lesson(chapter.id, lesson.id)}
                        prefetch={isNext || undefined}
                        className="flex min-h-11 items-center hover:underline"
                      >
                        {lesson.title}
                      </Link>
                    </h3>
                    <LessonInfo lesson={lesson} />
                  </div>
                  {isNext && <Badge variant="primary">השיעור הבא</Badge>}
                </li>
              );
            })}
          </ol>
        </Card>
        {hidden.length > 0 && (
          <details className="text-muted-foreground">
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium underline-offset-4 hover:underline">
              {countLabel(hidden.length, "נושא אחד", "נושאים")} בלי חומר עדיין
            </summary>
            <ul className="space-y-1 pt-1">
              {hidden.map((lesson) => (
                <li key={lesson.id}>
                  <Link
                    href={routes.lesson(chapter.id, lesson.id)}
                    className="inline-flex min-h-11 items-center hover:underline"
                  >
                    {lesson.title}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}

function LessonInfo({ lesson }: { lesson: Lesson }) {
  const { state } = lesson;
  const started = state === "ready" && !lesson.completed && lesson.position > 0;
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {state === "no-material" ? (
        "אין עדיין חומר על הנושא"
      ) : (
        <>
          {state === "ready" && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-3.5" aria-hidden />
              {formatDuration(lesson.minutes)}
            </span>
          )}
          <span>{countLabel(lesson.conceptCount, "מושג אחד", "מושגים")}</span>
          {state === "unwritten" && <span>ייכתב בפתיחה</span>}
          {state === "writing" && <span className="text-ai">בכתיבה</span>}
          {state === "failed" && <span className="text-destructive">הכתיבה נכשלה</span>}
          {lesson.completed && <span className="font-medium text-success">השיעור הושלם</span>}
          {started && <span>נקרא {formatPercent(lesson.position)}</span>}
          {lessonPoints(lesson) > 0 && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Star className="size-3.5 fill-current text-star" aria-hidden />
              {lessonPoints(lesson)} נקודות
            </span>
          )}
        </>
      )}
    </p>
  );
}
