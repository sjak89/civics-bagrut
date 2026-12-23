import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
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

  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight sm:text-[2rem]">
            שלום, בוא נתקדם לקראת הבגרות!
          </h1>
          <ExamCountdown initial={profile.preferences} />
        </div>
        {next && <TodayHero next={next} plan={plan} />}
      </div>
      <FilmMaker userId={userId} />
      <InstallCard />
      {insights.recommendations.length > 0 && (
        <Section title="מה כדאי לחזק" link={{ href: routes.statistics, label: "לכל ההמלצות" }}>
          <RecommendationList items={insights.recommendations.slice(0, 3)} />
        </Section>
      )}
      <Section title="איפה עומדים" link={{ href: routes.statistics, label: "לכל הנתונים" }}>
        <Overview summary={summary} weakTopics={insights.weak.slice(0, 4)} />
      </Section>
      <Section title="פעולות מהירות">
        <QuickActions />
      </Section>
      <Section title="מפת החומר לבגרות" link={{ href: routes.learn, label: "למרכז הלמידה" }}>
        {chapters.length > 0 ? (
          <CurriculumMap chapters={chapters} />
        ) : (
          <EmptyState title="עוד אין פרקים" text="החומר לבגרות יופיע כאן ברגע שיתווסף." />
        )}
      </Section>
    </div>
  );
}
