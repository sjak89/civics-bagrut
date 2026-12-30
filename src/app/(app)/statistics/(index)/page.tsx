import { BookOpenCheck, ChartSpline, Clock, Flame, RotateCcw, Scale, Target } from "lucide-react";
import type { Metadata } from "next";

import { Disclosure } from "@/components/shared/disclosure";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { Bars } from "@/features/analytics/bars";
import { GradeChart } from "@/features/analytics/grade-chart";
import { RecommendationList } from "@/features/analytics/recommendation-list";
import { StudyTime } from "@/features/analytics/study-time";
import { ActivityCalendar } from "@/features/statistics/activity-calendar";
import { countLabel, formatDuration, formatDurationShort, formatPercent } from "@/lib/format";
import { services } from "@/services";
import type { CardRating, GradeSource, Statistics, TopicInsight } from "@/types/domain";

export const metadata: Metadata = { title: "ההתקדמות שלי" };

const TOPICS_SHOWN = 6;

const sources: Record<GradeSource, { title: string; one: string; many: string; href: string }> = {
  practice: { title: "תרגול", one: "תשובה אחת", many: "תשובות", href: routes.practice },
  check: { title: "מבחנים בסוף שיעור", one: "מבחן אחד", many: "מבחנים", href: routes.learn },
  oral: { title: "בחינות בעל פה", one: "בחינה אחת", many: "בחינות", href: routes.oralExam },
  written: { title: "בחינות בכתב", one: "בחינה אחת", many: "בחינות", href: routes.simulator },
};

const ratings: { rating: CardRating; title: string }[] = [
  { rating: "known", title: "ידעתי" },
  { rating: "almost", title: "כמעט" },
  { rating: "unknown", title: "לא ידעתי" },
];

export default async function StatisticsPage() {
  const [summary, statistics, insights, chapters] = await Promise.all([
    services.learning.getSummary(),
    services.analytics.getStatistics(),
    services.analytics.getInsights(),
    services.learning.getChapters(),
  ]);
  const practiced = chapters.filter((chapter) => chapter.mastery !== null);
  const notPracticed = chapters.length - practiced.length;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="space-y-6">
        <PageHeader
          inBar
          title="ההתקדמות שלי"
          description="כל הנתונים כאן נאספים מהשיעורים, מהתרגולים ומהבחינות שלך."
        />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
          <StatCard
            icon={BookOpenCheck}
            hue={250}
            label="שיעורים שהושלמו"
            value={String(summary.lessonsCompleted)}
            detail={`${formatPercent(summary.overallProgress)} מהחומר`}
          />
          <StatCard
            icon={Target}
            hue={345}
            label="ציון ממוצע"
            value={summary.averageGrade === null ? "אין עדיין" : String(summary.averageGrade)}
            detail={summary.averageGrade === null ? "יחושב אחרי תרגול" : "בתרגול ובבחינות"}
          />
          <StatCard
            icon={Clock}
            hue={295}
            label="זמן למידה"
            value={formatDurationShort(summary.studyMinutesThisWeek)}
            detail="השבוע"
          />
          <StatCard
            icon={Flame}
            hue={35}
            label="רצף למידה"
            value={countLabel(summary.streakDays, "יום אחד", "ימים")}
            detail="ברצף"
          />
        </div>
      </div>

      <Section title="ההמלצות שלך" link={{ href: routes.history(), label: "להיסטוריית הלמידה" }}>
        {insights.recommendations.length > 0 ? (
          <RecommendationList items={insights.recommendations} />
        ) : (
          <Card>
            <EmptyState
              title="עוד אין המלצות"
              text="ההמלצות נבנות רק מהתוצאות שלך. אחרי כמה תשובות בכל נושא אפשר יהיה לומר מה כדאי לחזק."
              link={{ href: routes.practice, label: "להתחיל לתרגל" }}
            />
          </Card>
        )}
      </Section>

      <div className="space-y-3">
        <Disclosure icon={<Scale />} title="מה חזק ומה צריך חיזוק" detail="לפי נושא ולפי פרק">
          <div className="rounded-b-xl bg-background/70 p-3 sm:p-4">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 lg:gap-5">
              <TopicCard
                title="נושאים לחיזוק"
                description="כמה תשובות אחרונות מתחת ל־70"
                topics={insights.weak}
                empty="אין כרגע נושא שכמה תשובות בו היו חלשות."
              />
              <TopicCard
                title="נושאים חזקים"
                description="ממוצע של 85 ומעלה בתשובות האחרונות"
                topics={insights.strong}
                empty="נושא יופיע כאן אחרי שלוש תשובות לפחות, עם ממוצע של 85 ומעלה."
              />
              <Card className="lg:col-span-2">
                <CardHeader>
                  <div>
                    <CardTitle>שליטה לפי פרק</CardTitle>
                    <CardDescription>הממוצע של 20 התשובות האחרונות בכל פרק</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="pt-3 sm:pt-4">
                  <Bars
                    label="ציון ממוצע בפרק"
                    items={practiced.map((chapter) => ({
                      id: chapter.id,
                      title: chapter.title,
                      value: chapter.mastery,
                      href: routes.chapter(chapter.id),
                    }))}
                  />
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {[
                      notPracticed > 0 &&
                        `${countLabel(notPracticed, "פרק אחד עוד לא תורגל", "פרקים עוד לא תורגלו")}.`,
                      insights.undecided > 0 &&
                        `${insights.undecided === 1 ? "בנושא אחד" : `ב־${insights.undecided} נושאים`} עוד אין מספיק תשובות כדי לקבוע.`,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </Disclosure>
        <Disclosure icon={<ChartSpline />} title="ציונים" detail="לאורך זמן, לפי סוג ובבחינות">
          <div className="rounded-b-xl bg-background/70 p-3 sm:p-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
              <GradeChart
                title="ציונים לאורך זמן"
                unit="ממוצע שבועי"
                caption="ציון ממוצע בכל שבוע"
                points={statistics.grades}
                empty={{
                  title: "עוד אין ציונים",
                  text: "הגרף יתחיל להתמלא אחרי התרגול הראשון.",
                  link: { href: routes.practice, label: "לתרגול" },
                }}
              />
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>ציון ממוצע לפי סוג</CardTitle>
                    <CardDescription>מ־0 עד 100</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="pt-3 sm:pt-4">
                  <Bars
                    label="ציון ממוצע"
                    items={statistics.averages.map(({ source, average, count }) => {
                      const { title, one, many, href } = sources[source];
                      return {
                        id: source,
                        title,
                        detail: count === 0 ? "אין עדיין" : countLabel(count, one, many),
                        value: average,
                        href,
                      };
                    })}
                  />
                </CardContent>
              </Card>
              <GradeChart
                title="התקדמות בבחינות בעל פה"
                unit="ציון בכל בחינה"
                caption="הציון בכל בחינה בעל פה"
                points={statistics.oral}
                empty={{
                  title: "עוד לא הייתה בחינה בעל פה",
                  text: "אחרי כל בחינה יתווסף כאן הציון שלה.",
                  link: { href: routes.oralExam, label: "לבחינה בעל פה" },
                }}
              />
              <GradeChart
                title="התקדמות בבחינות בכתב"
                unit="ציון בכל בחינה"
                caption="הציון בכל בחינה בכתב"
                points={statistics.written}
                empty={{
                  title: "עוד לא הייתה בחינה בכתב",
                  text: "אחרי כל בחינה יתווסף כאן הציון שלה.",
                  link: { href: routes.simulator, label: "לסימולטור" },
                }}
              />
            </div>
          </div>
        </Disclosure>

        <Disclosure icon={<Clock />} title="זמן למידה" detail="דקות וימי למידה">
          <div className="rounded-b-xl bg-background/70 p-3 sm:p-4">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-5">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>דקות למידה</CardTitle>
                    <CardDescription>
                      {`${formatDuration(statistics.totalMinutes)} בסך הכול`}
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <StudyTime week={statistics.week} weeks={statistics.weeks} />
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
        </Disclosure>

        <Disclosure icon={<RotateCcw />} title="טעויות וזיכרון" detail="טעויות שתוקנו וכרטיסיות">
          <div className="rounded-b-xl bg-background/70 p-3 sm:p-4">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 lg:gap-5">
              <Mistakes {...statistics.mistakes} />
              <Cards {...statistics.cards} />
            </div>
          </div>
        </Disclosure>
      </div>
    </div>
  );
}

function TopicCard({
  title,
  description,
  topics,
  empty,
}: {
  title: string;
  description: string;
  topics: TopicInsight[];
  empty: string;
}) {
  const more = topics.length - TOPICS_SHOWN;
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="pt-3 sm:pt-4">
        {topics.length === 0 && (
          <p className="py-2 leading-relaxed text-muted-foreground">{empty}</p>
        )}
        <Bars
          label="ציון ממוצע בנושא"
          items={topics.slice(0, TOPICS_SHOWN).map((topic) => ({
            id: `${topic.chapterId} ${topic.topic}`,
            title: topic.topic,
            detail: `${countLabel(topic.answers, "תשובה אחת", "תשובות")}, ${topic.chapterTitle}`,
            value: topic.score,
            href: topic.lessonId
              ? routes.lesson(topic.chapterId, topic.lessonId)
              : routes.chapter(topic.chapterId),
          }))}
        />
        {more > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            ועוד {countLabel(more, "נושא אחד", "נושאים")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Mistakes({ questions, repaired, repeated, repeatedCount }: Statistics["mistakes"]) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>טעויות</CardTitle>
          <CardDescription>שאלות תרגול שנענו לא נכון</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="pt-3 sm:pt-4">
        {questions === 0 ? (
          <p className="py-2 leading-relaxed text-muted-foreground">
            עוד אין טעויות. שאלות שייענו לא נכון יישמרו כאן לחזרה.
          </p>
        ) : (
          <>
            <Bars
              label="טעויות"
              items={[
                {
                  id: "repaired",
                  title: "טעויות שתוקנו",
                  detail: "בפעם האחרונה התשובה הייתה נכונה",
                  value: (repaired / questions) * 100,
                  text: `${repaired} מתוך ${questions}`,
                },
              ]}
            />
            {repeatedCount > 0 && (
              <div className="mt-4 border-t pt-4">
                <h3 className="font-semibold">
                  {countLabel(repeatedCount, "טעות אחת שחוזרת", "טעויות שחוזרות")}
                </h3>
                <ul className="mt-2 divide-y">
                  {repeated.map((item) => (
                    <li key={item.id} className="py-3">
                      <span className="line-clamp-2 leading-snug wrap-anywhere">{item.prompt}</span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {item.topic}, {item.wrongAnswers} תשובות לא נכונות
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Cards({ reviewed, due, longTerm, ratings: counts, retention }: Statistics["cards"]) {
  const total = counts.known + counts.almost + counts.unknown;
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>זכירה של כרטיסיות</CardTitle>
          <CardDescription>כרטיסיות שכבר ראית לפני כן, ב־30 הימים האחרונים</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="pt-3 sm:pt-4">
        {reviewed === 0 ? (
          <p className="py-2 leading-relaxed text-muted-foreground">
            אחרי חזרות על כרטיסיות יופיע כאן כמה מהן נשארו בזיכרון.
          </p>
        ) : (
          <>
            {retention === null ? (
              <p className="py-2 leading-relaxed text-muted-foreground">
                עוד אין מספיק חזרות כדי לחשב כמה נשאר בזיכרון.
              </p>
            ) : (
              <>
                <p className="text-4xl font-bold tracking-tight">{formatPercent(retention)}</p>
                <p className="mt-1 mb-3 text-sm text-muted-foreground">מהחזרות היו ״ידעתי״</p>
                <Bars
                  label="חזרות"
                  items={ratings.map(({ rating, title }) => ({
                    id: rating,
                    title,
                    value: (counts[rating] / total) * 100,
                    text: String(counts[rating]),
                  }))}
                />
              </>
            )}
            <p className="mt-4 border-t pt-4 text-sm leading-relaxed text-muted-foreground">
              {`כרטיסיות שנלמדו: ${reviewed}. חוזרות רק אחרי שבועיים או יותר: ${longTerm}. מחכות לחזרה עכשיו: ${due}.`}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
