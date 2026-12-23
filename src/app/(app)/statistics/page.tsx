import { BookOpenCheck, Clock, Flame, Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ColumnChart } from "@/components/charts/column-chart";
import { LineChart } from "@/components/charts/line-chart";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { ActivityCalendar } from "@/features/statistics/activity-calendar";
import { countLabel, formatDurationShort, formatPercent } from "@/lib/format";
import { services } from "@/services";
import type { GradePoint } from "@/types/domain";

export const metadata: Metadata = { title: "ההתקדמות שלי" };

export default async function StatisticsPage() {
  const [summary, statistics, chapters] = await Promise.all([
    services.learning.getSummary(),
    services.learning.getStatistics(),
    services.learning.getChapters(),
  ]);
  const practiced = chapters.flatMap((chapter) =>
    chapter.mastery === null ? [] : [{ ...chapter, mastery: chapter.mastery }],
  );
  const notPracticed = chapters.length - practiced.length;
  const { grades } = statistics;
  // Round axes that always fit the data.
  const minutesStep = Math.max(
    20,
    Math.ceil(Math.max(...statistics.week.map((day) => day.minutes)) / 60) * 20,
  );
  const gradesFrom = grades.some((point) => point.grade < 50) ? 0 : 50;

  return (
    <div className="space-y-6">
      <PageHeader title="ההתקדמות שלי" description="זמן למידה, ציונים ושליטה בכל פרק." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        <StatCard
          icon={BookOpenCheck}
          label="שיעורים שהושלמו"
          value={String(summary.lessonsCompleted)}
          detail={`${formatPercent(summary.overallProgress)} מהחומר`}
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

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>זמן למידה השבוע</CardTitle>
              <CardDescription>דקות ביום</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ColumnChart
              caption="דקות למידה בכל יום השבוע"
              max={minutesStep * 3.75}
              ticks={[0, 1, 2, 3].map((step) => step * minutesStep)}
              data={statistics.week.map((day) => ({
                label: day.label,
                fullLabel: day.fullLabel,
                value: day.minutes,
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>ציוני תרגול לאורך זמן</CardTitle>
              <CardDescription>{gradeTrend(grades)}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {grades.length === 0 ? (
              <EmptyState
                title="עוד אין ציונים"
                text="הגרף יתחיל להתמלא אחרי התרגול הראשון."
                link={{ href: routes.practice, label: "לתרגול" }}
              />
            ) : (
              <LineChart
                caption="ציון תרגול ממוצע בכל שבוע"
                min={gradesFrom}
                max={100}
                ticks={gradesFrom === 0 ? [0, 20, 40, 60, 80, 100] : [50, 60, 70, 80, 90, 100]}
                data={grades.map((point) => ({ label: point.label, value: point.grade }))}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-5">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>שליטה לפי פרק</CardTitle>
              <CardDescription>ציון תרגול ממוצע, מ־0 עד 100</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-3 sm:pt-4">
            <ul>
              {practiced.map((chapter) => (
                <li key={chapter.id}>
                  <Link
                    href={routes.chapter(chapter.id)}
                    className="-mx-3 block rounded-md px-3 py-2.5 transition-colors hover:bg-accent"
                  >
                    <span className="mb-2 flex items-baseline justify-between gap-3 text-[0.9375rem]">
                      <span>{chapter.title}</span>
                      <span className="font-semibold">{chapter.mastery}</span>
                    </span>
                    <Progress value={chapter.mastery} label={`ציון ממוצע בפרק ${chapter.title}`} />
                  </Link>
                </li>
              ))}
            </ul>
            {notPracticed > 0 && (
              <p className="mt-3 border-t pt-4 text-sm text-muted-foreground">
                {countLabel(notPracticed, "פרק אחד עוד לא תורגל", "פרקים עוד לא תורגלו")}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>ימי למידה</CardTitle>
              <CardDescription>חמשת השבועות האחרונים</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ActivityCalendar weeks={statistics.activity} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function gradeTrend(grades: GradePoint[]) {
  if (grades.length < 2) return "ממוצע שבועי";
  const change = grades[grades.length - 1].grade - grades[0].grade;
  if (change === 0) return "ממוצע שבועי, ללא שינוי";
  return `ממוצע שבועי, ${change > 0 ? "עלייה" : "ירידה"} של ${countLabel(Math.abs(change), "נקודה אחת", "נקודות")}`;
}
