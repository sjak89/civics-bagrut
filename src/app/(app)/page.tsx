import { DemoBadge } from "@/components/shared/demo-badge";
import { Section } from "@/components/shared/section";
import { routes } from "@/config/navigation";
import { CurriculumMap } from "@/features/dashboard/curriculum-map";
import { ExamCountdown } from "@/features/dashboard/exam-countdown";
import { Overview } from "@/features/dashboard/overview";
import { QuickActions } from "@/features/dashboard/quick-actions";
import { TodayHero } from "@/features/dashboard/today-hero";
import { services } from "@/services";

export default async function DashboardPage() {
  const [summary, next, plan, weakTopics, chapters] = await Promise.all([
    services.learning.getSummary(),
    services.learning.getNextLesson(),
    services.learning.getTodayPlan(),
    services.learning.getWeakTopics(),
    services.learning.getChapters(),
  ]);

  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <DemoBadge className="mb-3 lg:hidden" />
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight sm:text-[2rem]">
            שלום, בוא נתקדם לקראת הבגרות!
          </h1>
          <ExamCountdown />
        </div>
        <TodayHero next={next} plan={plan} />
      </div>
      <Section title="איפה עומדים" link={{ href: routes.statistics, label: "לכל הנתונים" }}>
        <Overview summary={summary} weakTopics={weakTopics} />
      </Section>
      <Section title="פעולות מהירות">
        <QuickActions />
      </Section>
      <Section title="מפת החומר לבגרות" link={{ href: routes.learn, label: "למרכז הלמידה" }}>
        <CurriculumMap chapters={chapters} />
      </Section>
    </div>
  );
}
