import type { Metadata } from "next";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ChapterBrowser } from "@/features/learn/chapter-browser";
import { formatPercent } from "@/lib/format";
import { services } from "@/services";

export const metadata: Metadata = { title: "מרכז הלמידה" };

export default async function LearnPage() {
  const [chapters, summary] = await Promise.all([
    services.learning.getChapters(),
    services.learning.getSummary(),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader
        title="מרכז הלמידה"
        description="כל החומר לבגרות, מחולק לפרקים ולשיעורים קצרים."
      />
      <Card className="p-5 sm:p-6">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <p className="font-medium">
            {summary.lessonsCompleted} מתוך {summary.lessonsTotal} שיעורים הושלמו
          </p>
          <p className="text-xl font-bold">{formatPercent(summary.overallProgress)}</p>
        </div>
        <Progress value={summary.overallProgress} label="התקדמות כללית בחומר" className="h-2.5" />
      </Card>
      {chapters.length > 0 ? (
        <ChapterBrowser chapters={chapters} />
      ) : (
        <EmptyState title="עוד אין פרקים" text="החומר לבגרות יופיע כאן ברגע שיתווסף." />
      )}
    </div>
  );
}
