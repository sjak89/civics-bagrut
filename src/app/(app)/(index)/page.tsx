import { ChartColumn } from "lucide-react";

import { Disclosure } from "@/components/shared/disclosure";
import { EmptyState } from "@/components/shared/empty-state";
import Link from "@/components/shared/link";
import { Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { routes } from "@/config/navigation";
import { RecommendationList } from "@/features/analytics/recommendation-list";
import { ExamCountdown } from "@/features/dashboard/exam-countdown";
import { Journey } from "@/features/dashboard/journey";
import { Overview } from "@/features/dashboard/overview";
import { QuickActions } from "@/features/dashboard/quick-actions";
import { TodayHero } from "@/features/dashboard/today-hero";
import { InstallRow } from "@/features/install/install-offer";
import { FilmMaker } from "@/features/learn/live/film-maker";
import { requireSession } from "@/lib/auth/session";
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
    <div className="space-y-7 lg:space-y-8">
      <div className="space-y-3.5 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <h1 className="text-[clamp(1.125rem,6vw,1.625rem)] leading-tight font-extrabold tracking-tight lg:text-[2.75rem] lg:leading-[1.08]">
            שלום, בוא נתקדם לקראת הבגרות!
          </h1>
          <ExamCountdown initial={profile.preferences} />
        </div>
        {next && <TodayHero next={next} plan={plan} />}
        <InstallRow />
        <QuickActions />
      </div>
      <Section title="המסע לבגרות" link={{ href: routes.learn, label: "לכל הפרקים" }}>
        {chapters.length > 0 ? (
          <Journey chapters={chapters} />
        ) : (
          <EmptyState title="עוד אין פרקים" text="החומר לבגרות יופיע כאן ברגע שיתווסף." />
        )}
      </Section>
      <FilmMaker userId={userId} />
      {insights.recommendations.length > 0 && (
        <Section title="מה כדאי לחזק" link={{ href: routes.statistics, label: "לכל ההמלצות" }}>
          <RecommendationList items={insights.recommendations.slice(0, 2)} />
        </Section>
      )}
      {/* The numbers are one press away, so that the page stays short. */}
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
    </div>
  );
}
