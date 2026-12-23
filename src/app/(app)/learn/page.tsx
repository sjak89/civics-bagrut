import { Bookmark } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { ChapterBrowser } from "@/features/learn/chapter-browser";
import { FilmMaker } from "@/features/learn/live/film-maker";
import { requireSession } from "@/lib/auth/session";
import { formatPercent } from "@/lib/format";
import { services } from "@/services";

export const metadata: Metadata = { title: "מרכז הלמידה" };

export default async function LearnPage() {
  const [{ userId }, chapters, summary] = await Promise.all([
    requireSession(),
    services.learning.getChapters(),
    services.learning.getSummary(),
  ]);
  const hasMaterial = chapters.some((chapter) =>
    chapter.lessons.some((lesson) => lesson.conceptCount > 0),
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title="מרכז הלמידה"
        description="נושאי הבגרות, עם שיעורים שנכתבים מהחומרים שלך."
        actions={
          <Button asChild variant="secondary">
            <Link href={routes.savedPlaces}>
              <Bookmark aria-hidden />
              סימניות והדגשות
            </Link>
          </Button>
        }
      />
      <FilmMaker userId={userId} />
      <Card className="p-5 sm:p-6">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <p className="font-medium">
            {summary.lessonsCompleted} מתוך {summary.lessonsTotal} שיעורים הושלמו
          </p>
          <p className="text-xl font-bold">{formatPercent(summary.overallProgress)}</p>
        </div>
        <Progress value={summary.overallProgress} label="התקדמות כללית בחומר" className="h-2.5" />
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
