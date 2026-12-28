import { Bookmark, Star } from "lucide-react";
import type { Metadata } from "next";

import { EmptyState } from "@/components/shared/empty-state";
import Link from "@/components/shared/link";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { ChapterBrowser } from "@/features/learn/chapter-browser";
import { FilmMaker } from "@/features/learn/live/film-maker";
import { requireSession } from "@/lib/auth/session";
import { countLabel } from "@/lib/format";
import { splitByMaterial } from "@/lib/progress";
import { services } from "@/services";

export const metadata: Metadata = { title: "מרכז הלמידה" };

export default async function LearnPage() {
  const [{ userId }, chapters, summary] = await Promise.all([
    requireSession(),
    services.learning.getChapters(),
    services.learning.getSummary(),
  ]);
  const open = chapters.flatMap((chapter) => splitByMaterial(chapter).open.lessons);
  const done = open.filter((lesson) => lesson.completed).length;
  const progress = open.length > 0 ? Math.round((done / open.length) * 100) : 0;
  const hasMaterial = chapters.some((chapter) =>
    chapter.lessons.some((lesson) => lesson.conceptCount > 0),
  );
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <div className="max-lg:-mb-4">
        <PageHeader
          inBar
          title="מרכז הלמידה"
          description="נושאי הבגרות, עם שיעורים שנכתבים מהחומרים שלך."
          actions={
            <Button asChild variant="secondary" className="max-lg:hidden">
              <Link href={routes.savedPlaces}>
                <Bookmark aria-hidden />
                סימניות והדגשות
              </Link>
            </Button>
          }
        />
      </div>
      {/* On a phone the chapters come first. */}
      <div className="max-lg:order-last">
        <FilmMaker userId={userId} />
      </div>
      <Card className="p-4 sm:p-6">
        <div className="mb-2 flex items-center justify-between gap-3 lg:mb-3">
          <p className="font-medium max-lg:text-[0.9375rem]">
            {hasMaterial
              ? `${done} מתוך ${countLabel(open.length, "שיעור אחד", "שיעורים")} עם חומר הושלמו`
              : `${summary.lessonsCompleted} מתוך ${summary.lessonsTotal} שיעורים הושלמו`}
          </p>
          <p className="flex shrink-0 items-center gap-1.5 text-lg font-bold max-lg:hidden">
            <Star className="size-5 fill-current text-star" aria-hidden />
            {summary.points} נקודות
          </p>
          <Button asChild variant="secondary" size="icon" className="-my-1 shrink-0 lg:hidden">
            <Link href={routes.savedPlaces} aria-label="סימניות והדגשות">
              <Bookmark aria-hidden />
            </Link>
          </Button>
        </div>
        <Progress
          value={hasMaterial ? progress : summary.overallProgress}
          label="התקדמות כללית בחומר"
          className="h-2.5"
        />
      </Card>
      {!hasMaterial && (
        <Card>
          <EmptyState
            title="השיעורים מחכים לחומר שלך"
            text="אחרי שקובץ מנותח, הנושאים שבו מסתדרים כאן בפרקים, וכל שיעור נכתב כשפותחים אותו."
            link={{ href: routes.materials, label: "העלאת קבצים" }}
          />
        </Card>
      )}
      {chapters.length > 0 ? (
        <ChapterBrowser chapters={chapters} />
      ) : (
        <EmptyState title="עוד אין פרקים" text="החומר לבגרות יופיע כאן ברגע שיתווסף." />
      )}
    </div>
  );
}
