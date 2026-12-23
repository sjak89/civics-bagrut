import { BookOpenCheck, ChevronLeft, Clock, Flame, Target } from "lucide-react";
import Link from "next/link";

import { ProgressRing } from "@/components/charts/progress-ring";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { countLabel, formatDurationShort, formatPercent } from "@/lib/format";
import type { LearningSummary, WeakTopic } from "@/types/domain";

export function Overview({
  summary,
  weakTopics,
}: {
  summary: LearningSummary;
  weakTopics: WeakTopic[];
}) {
  const remaining = summary.lessonsTotal - summary.lessonsCompleted;
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,3fr)_minmax(0,5fr)_minmax(0,4fr)] lg:gap-5">
      <Card className="flex items-center gap-6 p-6 lg:flex-col lg:justify-center lg:gap-5 lg:text-center">
        <ProgressRing value={summary.overallProgress} label="התקדמות כללית" size={136}>
          <span className="text-3xl font-bold tracking-tight">
            {formatPercent(summary.overallProgress)}
          </span>
        </ProgressRing>
        <div>
          <h3 className="text-lg font-semibold">התקדמות כללית</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {remaining === 0
              ? "כל השיעורים הושלמו"
              : `עוד ${countLabel(remaining, "שיעור אחד", "שיעורים")} להשלמת החומר`}
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:gap-5">
        <StatCard
          icon={BookOpenCheck}
          label="שיעורים שהושלמו"
          value={String(summary.lessonsCompleted)}
          detail={`מתוך ${summary.lessonsTotal}`}
        />
        <StatCard
          icon={Target}
          label="ציון תרגול ממוצע"
          value={summary.averageGrade === null ? "אין עדיין" : String(summary.averageGrade)}
          detail={summary.averageGrade === null ? "יחושב אחרי תרגול" : "בכל הפרקים"}
        />
        <StatCard
          icon={Clock}
          label="זמן למידה"
          value={formatDurationShort(summary.studyMinutesThisWeek)}
          detail="השבוע"
        />
        <StatCard
          icon={Flame}
          label="רצף למידה"
          value={countLabel(summary.streakDays, "יום אחד", "ימים")}
          detail="ברצף"
        />
      </div>

      <Card className="md:col-span-2 lg:col-span-1">
        <CardHeader>
          <div>
            <CardTitle>נושאים לחיזוק</CardTitle>
            <CardDescription>לפי ציוני התרגול הנמוכים ביותר</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-1 pt-3 sm:pt-3">
          {weakTopics.length === 0 && (
            <p className="py-4 leading-relaxed text-muted-foreground">
              {summary.averageGrade === null
                ? "אחרי כמה תרגולים יופיעו כאן הנושאים שכדאי לחזק."
                : "אין כרגע נושא חלש. ממשיכים ככה."}
            </p>
          )}
          {weakTopics.map((topic) => (
            <Link
              key={topic.chapterId}
              href={routes.chapter(topic.chapterId)}
              className="-mx-3 flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-accent"
            >
              <span className="min-w-0 flex-1">
                <span className="mb-2 flex items-baseline justify-between gap-3 text-[0.9375rem]">
                  <span className="font-medium">{topic.title}</span>
                  <span className="font-semibold">{topic.mastery}</span>
                </span>
                <Progress value={topic.mastery} label={`ציון ממוצע בנושא ${topic.title}`} />
              </span>
              <ChevronLeft className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
