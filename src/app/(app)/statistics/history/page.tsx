import {
  BookOpenCheck,
  FileText,
  ListChecks,
  Mic,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";

import { BackLink } from "@/components/shared/back-link";
import { EmptyState } from "@/components/shared/empty-state";
import Link from "@/components/shared/link";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { formatDayTitle, formatDuration, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { services } from "@/services";
import type { HistoryKind } from "@/types/domain";

export const metadata: Metadata = { title: "היסטוריית הלמידה" };

const kinds: Record<HistoryKind, { label: string; icon: LucideIcon }> = {
  lesson: { label: "שיעורים", icon: BookOpenCheck },
  check: { label: "מבחני שיעור", icon: ListChecks },
  practice: { label: "תרגולים", icon: PencilLine },
  oral: { label: "בעל פה", icon: Mic },
  written: { label: "בכתב", icon: FileText },
};
const isKind = (value: unknown): value is HistoryKind =>
  typeof value === "string" && Object.hasOwn(kinds, value);

export default async function HistoryPage({ searchParams }: PageProps<"/statistics/history">) {
  const query = await searchParams;
  const kind = isKind(query.kind) ? query.kind : null;
  const before =
    typeof query.before === "string" && !Number.isNaN(Date.parse(query.before))
      ? query.before
      : null;
  const { days, next } = await services.analytics.getHistory({ kind, before });
  const filters = [
    { value: null, label: "הכול" },
    ...Object.entries(kinds).map(([value, { label }]) => ({ value: value as HistoryKind, label })),
  ];

  return (
    <div className="space-y-6">
      <div>
        <BackLink href={routes.statistics}>ההתקדמות שלי</BackLink>
        <PageHeader
          inBar
          title="היסטוריית הלמידה"
          description="כל שיעור, תרגול ובחינה, מהחדש לישן. לחיצה פותחת אותם שוב."
        />
      </div>

      <nav aria-label="סינון לפי סוג">
        <ul className="flex flex-wrap gap-2">
          {filters.map((filter) => (
            <li key={filter.label}>
              <Link
                href={routes.history(filter.value ?? undefined)}
                prefetch
                aria-current={filter.value === kind ? "true" : undefined}
                className={cn(
                  "inline-flex h-11 items-center rounded-full border bg-card px-4 text-sm font-medium transition-colors hover:bg-accent",
                  filter.value === kind &&
                    "border-primary bg-primary text-primary-foreground hover:bg-primary",
                )}
              >
                {filter.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {days.length === 0 && (
        <Card>
          {before ? (
            <EmptyState title="אין פריטים ישנים יותר" text="כאן מתחילה היסטוריית הלמידה." />
          ) : kind ? (
            <EmptyState title="עוד אין כאן כלום" text="עוד לא נשמר משהו מהסוג הזה." />
          ) : (
            <EmptyState
              title="ההיסטוריה עוד ריקה"
              text="כל שיעור שיושלם, תרגול או בחינה יישמרו כאן."
              link={{ href: routes.learn, label: "למרכז הלמידה" }}
            />
          )}
        </Card>
      )}

      {days.map((day) => (
        <section key={day.date} aria-labelledby={`day-${day.date}`}>
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 id={`day-${day.date}`} className="text-lg font-semibold">
              {formatDayTitle(day.date)}
            </h2>
            {day.studyMinutes > 0 && (
              <span className="text-sm text-muted-foreground">
                {formatDuration(day.studyMinutes)} של למידה
              </span>
            )}
          </div>
          <Card>
            <ul className="divide-y">
              {day.items.map((item) => {
                const Icon = kinds[item.kind].icon;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className="flex min-h-16 items-center gap-3.5 px-5 py-3 transition-colors hover:bg-accent sm:px-6"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug font-medium wrap-anywhere">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">
                          {item.detail}, <bdi>{formatTime(item.at)}</bdi>
                        </span>
                      </span>
                      {item.score !== null && (
                        <span className="text-lg font-bold tabular-nums">
                          <span className="sr-only">ציון </span>
                          {item.score}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </section>
      ))}

      {next && (
        <Button asChild variant="secondary" size="lg" className="w-full sm:w-auto">
          <Link href={routes.history(kind ?? undefined, next)}>פריטים ישנים יותר</Link>
        </Button>
      )}
    </div>
  );
}
