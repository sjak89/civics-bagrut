import { History, PencilLine } from "lucide-react";
import type { Metadata } from "next";

import { Disclosure } from "@/components/shared/disclosure";
import { EmptyState } from "@/components/shared/empty-state";
import Link from "@/components/shared/link";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { FocusRounds, RecurringMistakes } from "@/features/practice/focus-rounds";
import { dimensionNames, findPracticeMode, roundTitle } from "@/features/practice/modes";
import { RoundBuilder } from "@/features/practice/round-builder";
import { WaitingAnswers } from "@/features/practice/waiting-answers";
import { countLabel, formatDate } from "@/lib/format";
import { services } from "@/services";

export const metadata: Metadata = { title: "תרגול" };

export default async function PracticePage({ searchParams }: PageProps<"/practice">) {
  const [{ mode, chapter }, overview] = await Promise.all([
    searchParams,
    services.practice.getOverview(),
  ]);
  const chapterId = overview.chapters.find((item) => item.id === chapter)?.id ?? null;
  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        inBar
        title="תרגול"
        description="שאלות מהחומרים שלך, בסגנון הבגרות, עם בדיקה מיידית."
      />
      {overview.waiting > 0 && <WaitingAnswers count={overview.waiting} />}
      <FocusRounds
        cards={overview.cards}
        mistakes={overview.mistakes}
        weakTopics={overview.weakTopics}
        hasMaterial={overview.hasMaterial}
      />

      <Section title="תרגול חדש">
        {overview.hasMaterial ? (
          <RoundBuilder
            key={`${mode} ${chapterId}`}
            chapters={overview.chapters}
            initialMode={
              findPracticeMode(typeof mode === "string" ? mode : undefined)?.mode ?? "mixed"
            }
            initialChapterId={chapterId}
          />
        ) : (
          <Card>
            <EmptyState
              title="השאלות נכתבות מהחומרים שלך"
              text="אחרי העלאה וניתוח של קובץ אפשר לתרגל כאן כל נושא שמופיע בו."
              link={{ href: routes.materials, label: "להעלאת חומרים" }}
            />
          </Card>
        )}
      </Section>

      {overview.recurring.length > 0 && (
        <Section title="טעויות שחוזרות">
          <RecurringMistakes items={overview.recurring} />
        </Section>
      )}

      {overview.gaps.length > 0 && (
        <Disclosure
          icon={<PencilLine />}
          title="מה חסר בתשובות הפתוחות שלך"
          detail={"לפי התשובות האחרונות"}
        >
          <div className="space-y-4 border-t p-5">
            {overview.gaps.map((gap) => (
              <div key={gap.dimension}>
                <p className="mb-2 flex items-baseline justify-between gap-3 text-[0.9375rem]">
                  <span>
                    <span className="font-semibold">{dimensionNames[gap.dimension]}</span>
                    <span className="text-muted-foreground">
                      : חסר ב־{gap.times} מתוך {gap.answers} התשובות האחרונות
                    </span>
                  </span>
                  <span className="font-semibold">{gap.average}</span>
                </p>
                <Progress value={gap.average} label={`ממוצע ${dimensionNames[gap.dimension]}`} />
              </div>
            ))}
          </div>
        </Disclosure>
      )}

      {overview.rounds.length > 0 && (
        <Disclosure
          icon={<History />}
          title="התרגולים האחרונים"
          detail={countLabel(overview.rounds.length, "תרגול אחד", "תרגולים")}
        >
          <div className="divide-y border-t">
            {overview.rounds.map((round) => (
              <Link
                key={round.id}
                href={routes.practiceRound(round.id)}
                className="flex min-h-16 items-center gap-4 px-5 py-3 transition-colors last:rounded-b-xl hover:bg-accent sm:px-6"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{roundTitle(round.mode, round.focus)}</span>
                  <span className="block text-sm text-muted-foreground">
                    {formatDate(round.createdAt)}, {round.answered} מתוך {round.total}
                  </span>
                </span>
                {round.answered < round.total ? (
                  <Badge variant="primary">להמשך</Badge>
                ) : (
                  round.score !== null && (
                    <span className="text-lg font-bold tabular-nums">{round.score}</span>
                  )
                )}
              </Link>
            ))}
          </div>
        </Disclosure>
      )}
    </div>
  );
}
