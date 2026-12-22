import { ArrowLeft, Clock, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/shared/back-link";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { CompleteLesson } from "@/features/learn/complete-lesson";
import { LessonBody } from "@/features/learn/lesson-body";
import { LessonUpdate, LessonWriter } from "@/features/learn/lesson-writer";
import { countLabel, formatDuration } from "@/lib/format";
import { services } from "@/services";

type Props = PageProps<"/learn/[chapterId]/[lessonId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { chapterId, lessonId } = await params;
  const details = await services.lessons.getLesson(chapterId, lessonId);
  return { title: details?.lesson.title ?? "השיעור לא נמצא" };
}

export default async function LessonPage({ params }: Props) {
  const { chapterId, lessonId } = await params;
  const [details, chapters] = await Promise.all([
    services.lessons.getLesson(chapterId, lessonId),
    services.learning.getChapters(),
  ]);
  if (!details) notFound();
  const { lesson, chapter, content, next } = details;
  const chapterOf = Object.fromEntries(
    chapters.flatMap((item) => item.lessons.map((other) => [other.id, item.id])),
  );
  const hasMaterial = lesson.conceptCount > 0;

  return (
    <div className="space-y-6">
      <BackLink href={routes.chapter(chapter.id)}>{chapter.title}</BackLink>
      <header>
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight sm:text-[2rem]">
          {lesson.title}
        </h1>
        {content && (
          <p className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden />
              {formatDuration(lesson.minutes)}
            </span>
            {hasMaterial && (
              <span className="inline-flex items-center gap-1.5">
                <FileText className="size-4" aria-hidden />
                מבוסס על {countLabel(details.documentCount, "קובץ אחד", "קבצים")} שלך
              </span>
            )}
          </p>
        )}
      </header>

      {content ? (
        <>
          {(details.isOutdated || details.isWriting) && (
            <LessonUpdate
              key={details.writtenAt}
              lessonId={lesson.id}
              isWriting={details.isWriting}
              hasMaterial={hasMaterial}
            />
          )}
          <LessonBody
            key={`${lesson.id} ${details.writtenAt}`}
            details={{ ...details, content }}
            chapterOf={chapterOf}
          />
        </>
      ) : (
        <Card className="p-5 sm:p-7">
          {hasMaterial ? (
            <LessonWriter
              key={lesson.id}
              lessonId={lesson.id}
              isWriting={details.isWriting}
              error={details.error}
            />
          ) : (
            <EmptyState
              title="אין עדיין חומר על הנושא הזה"
              text="הנושא מופיע ברשימת הנושאים לבגרות, אבל אין עליו מידע בקבצים שלך. השיעור ייכתב כשיתווסף קובץ מתאים."
              link={{ href: routes.materials, label: "הוספת חומר" }}
            />
          )}
        </Card>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <CompleteLesson lessonId={lesson.id} completed={lesson.completed} />
        {next && (
          <Button asChild variant="secondary" className="max-w-full">
            <Link href={routes.lesson(next.chapterId, next.lesson.id)}>
              <span className="truncate">השיעור הבא: {next.lesson.title}</span>
              <ArrowLeft aria-hidden />
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
