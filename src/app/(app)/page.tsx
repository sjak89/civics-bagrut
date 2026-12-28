import { ChartColumn, Map as MapIcon } from "lucide-react";
import Link from "next/link";

import { Disclosure } from "@/components/shared/disclosure";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/navigation";
import { RecommendationList } from "@/features/analytics/recommendation-list";
import { CurriculumMap } from "@/features/dashboard/curriculum-map";
import { ExamCountdown } from "@/features/dashboard/exam-countdown";
import { Overview } from "@/features/dashboard/overview";
import { QuickActions } from "@/features/dashboard/quick-actions";
import { TodayHero } from "@/features/dashboard/today-hero";
import { FilmMaker } from "@/features/learn/live/film-maker";
import { InstallCard } from "@/features/install/install-card";
import { requireSession } from "@/lib/auth/session";
import { countLabel } from "@/lib/format";
import { services } from "@/services";

export default async function DashboardPage() {
  const [{ userId }, profile, summary, next, plan, insights, chapters] = await Promise.all([
    requireSession(),
    services.profile.getProfile(),
    services.learning.getSummary(),
    services.learning.getNextLesson(),
    services.analytics.getTodayPlan(),
    services.analytics.getInsights(),
    services.learning.getChapters(),
  ]);

  const { averageGrade, lessonsCompleted, lessonsTotal } = summary;

  return (
    <div className="space-y-8">
      <div className="space-y-4 sm:space-y-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight sm:text-[2rem]">
            שלום, בוא נתקדם לקראת הבגרות!
          </h1>
          <ExamCountdown initial={profile.preferences} />
        </div>
        {next && <TodayHero next={next} plan={plan} />}
        <QuickActions />
      </div>
      <FilmMaker userId={userId} />
      <InstallCard />
      {insights.recommendations.length > 0 && (
        <Section title="מה כדאי לחזק" link={{ href: routes.statistics, label: "לכל ההמלצות" }}>
          <RecommendationList items={insights.recommendations.slice(0, 2)} />
        </Section>
      )}
      {/* The numbers and the whole curriculum are one press away, so that the page stays short. */}
      <div className="space-y-3">
        <Disclosure
          icon={<ChartColumn />}
          title="איפה עומדים"
          detail={`${lessonsCompleted} מתוך ${lessonsTotal} שיעורים${averageGrade === null ? "" : `, ציון ממוצע ${averageGrade}`}`}
        >
          <div className="space-y-3 rounded-b-xl bg-background/70 p-3 sm:p-4">
            <Overview summary={summary} weakTopics={insights.weak.slice(0, 4)} />
            <Button asChild variant="ghost" className="text-primary">
              <Link href={routes.statistics}>לכל הנתונים</Link>
            </Button>
          </div>
        </Disclosure>
        <Disclosure
          icon={<MapIcon />}
          title="מפת החומר לבגרות"
          detail={countLabel(chapters.length, "פרק אחד", "פרקים")}
        >
          <div className="rounded-b-xl bg-background/70 p-3 sm:p-4">
            {chapters.length > 0 ? (
              <CurriculumMap chapters={chapters} />
            ) : (
              <EmptyState title="עוד אין פרקים" text="החומר לבגרות יופיע כאן ברגע שיתווסף." />
            )}
          </div>
        </Disclosure>
      </div>
    </div>
  );
}
