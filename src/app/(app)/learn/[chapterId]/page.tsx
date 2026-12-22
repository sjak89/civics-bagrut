import { ArrowRight, CircleCheck, Clock, MessageCircle, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProgressRing } from "@/components/charts/progress-ring";
import { ChapterIcon } from "@/components/shared/chapter-icon";
import { Notice } from "@/components/shared/notice";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { formatDuration, formatPercent } from "@/lib/format";
import { chapterProgress, nextLessonOf } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { services } from "@/services";

export async function generateStaticParams() {
  const chapters = await services.learning.getChapters();
  return chapters.map((chapter) => ({ chapterId: chapter.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/learn/[chapterId]">): Promise<Metadata> {
  const chapter = await services.learning.getChapter((await params).chapterId);
  return { title: chapter?.title ?? "הפרק לא נמצא" };
}

export default async function ChapterPage({ params }: PageProps<"/learn/[chapterId]">) {
  const chapter = await services.learning.getChapter((await params).chapterId);
  if (!chapter) notFound();

  const { completed, total, percent, status } = chapterProgress(chapter);
  const next = nextLessonOf(chapter);

  return (
    <div className="space-y-6">
      <Link
        href={routes.learn}
        className="inline-flex h-11 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowRight className="size-4" aria-hidden />
        לכל הפרקים
      </Link>

      <Card className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="min-w-0">
          <div className="flex items-center gap-4">
            <ChapterIcon name={chapter.icon} className="size-14 [&>svg]:size-7" />
            <div>
              <p className="text-sm text-muted-foreground">פרק {chapter.order}</p>
              <StatusBadge status={status} />
            </div>
          </div>
          <h1 className="mt-5 text-[1.75rem] leading-tight font-bold tracking-tight">
            {chapter.title}
          </h1>
          <p className="mt-2 max-w-[55ch] leading-relaxed text-muted-foreground">
            {chapter.description}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button asChild>
              <Link href={routes.practiceMode("mixed")}>
                <PencilLine aria-hidden />
                תרגול
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href={routes.tutor}>
                <MessageCircle aria-hidden />
                שאלה למורה
              </Link>
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-5 sm:flex-col sm:gap-3 sm:text-center">
          <ProgressRing value={percent} label="התקדמות בפרק" size={120} stroke={10}>
            <span className="text-2xl font-bold">{formatPercent(percent)}</span>
          </ProgressRing>
          <p className="text-sm text-muted-foreground">
            {completed} מתוך {total} שיעורים
            {chapter.mastery !== null && (
              <span className="block">
                ציון תרגול ממוצע:{" "}
                <strong className="font-semibold text-foreground">{chapter.mastery}</strong>
              </span>
            )}
          </p>
        </div>
      </Card>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">השיעורים בפרק</h2>
        <Notice variant="sample">
          תוכן השיעורים עצמו עדיין לא נכתב. הרשימה, המשכים וההתקדמות הם נתוני דוגמה.
        </Notice>
        <Card className="overflow-hidden">
          <ol className="divide-y">
            {chapter.lessons.map((lesson, index) => {
              const isNext = !lesson.completed && lesson.id === next.id;
              return (
                <li
                  key={lesson.id}
                  className={cn(
                    "flex items-center gap-4 px-5 py-4 sm:px-6",
                    isNext && "bg-primary-soft/60",
                  )}
                >
                  {lesson.completed ? (
                    <CircleCheck
                      className="size-7 shrink-0 text-success"
                      strokeWidth={1.75}
                      aria-label="הושלם"
                    />
                  ) : (
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-full border-2 text-[0.8125rem] font-semibold",
                        isNext
                          ? "border-primary text-primary"
                          : "border-input text-muted-foreground",
                      )}
                    >
                      {index + 1}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="leading-snug font-medium">{lesson.title}</h3>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Clock className="size-3.5" aria-hidden />
                      {formatDuration(lesson.minutes)}
                    </p>
                  </div>
                  {isNext && <Badge variant="primary">השיעור הבא</Badge>}
                </li>
              );
            })}
          </ol>
        </Card>
      </section>
    </div>
  );
}
