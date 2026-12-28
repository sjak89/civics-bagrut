"use client";

import { Clock, FileText, ListChecks, LoaderCircle, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { useHydrated } from "@/hooks/use-hydrated";
import { callApi } from "@/lib/api/client";
import { formatDuration } from "@/lib/format";
import type { WrittenExam } from "@/types/domain";

/** What waits inside, and the button that starts the clock. */
export function ExamIntro({ exam }: { exam: WrittenExam }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const required = exam.parts
    .flatMap((part) => part.groups)
    .reduce((sum, group) => sum + group.required, 0);

  async function start() {
    setIsStarting(true);
    setError(null);
    const result = await callApi(`/api/exams/${exam.id}/start`);
    if (result.ok) {
      router.push(routes.examRoom(exam.id));
      return;
    }
    setIsStarting(false);
    setError(result.message);
  }

  return (
    <Card className="flex flex-col overflow-hidden rounded-2xl">
      <dl className="grid grid-cols-3 gap-3 p-4 max-sm:text-center sm:flex sm:flex-wrap sm:gap-x-10 sm:gap-y-4 sm:p-8">
        {[
          {
            icon: Clock,
            label: "משך",
            value:
              exam.durationMinutes === null ? "בלי שעון" : formatDuration(exam.durationMinutes),
          },
          { icon: ListChecks, label: "מבנה", value: `${exam.parts.length} פרקים` },
          {
            icon: FileText,
            label: "שאלות",
            value:
              required === exam.questions.length
                ? String(required)
                : `${required} מתוך ${exam.questions.length}`,
          },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="items-center gap-3 sm:flex">
            <span className="grid size-11 place-items-center rounded-md bg-primary-soft text-primary max-sm:hidden">
              <Icon className="size-5" aria-hidden />
            </span>
            <div>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
      {/* On a phone the button comes before the list, so that it is on the first screen. */}
      <ol className="divide-y max-sm:order-last max-sm:border-t sm:border-y">
        {exam.parts.map((part) => (
          <li
            key={part.title}
            className="flex items-start justify-between gap-5 px-4 py-3.5 sm:px-8 sm:py-4"
          >
            <div>
              <h2 className="font-semibold">{part.title}</h2>
              <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                {part.instructions}
              </p>
            </div>
            <span className="shrink-0 font-semibold">{part.points} נק׳</span>
          </li>
        ))}
      </ol>
      <div className="space-y-4 px-4 pb-4 sm:p-6 sm:px-8">
        <p className="leading-relaxed text-muted-foreground">
          {exam.durationMinutes === null
            ? "התשובות נשמרות לבד. אפשר לצאת ולחזור בכל זמן."
            : "השעון מתחיל בלחיצה וממשיך גם אם יוצאים. התשובות נשמרות לבד, וכשהזמן נגמר הבחינה מוגשת."}
        </p>
        {error && (
          <Notice variant="error" role="alert">
            {error}
          </Notice>
        )}
        <Button
          size="lg"
          className="w-full sm:w-auto"
          disabled={!hydrated || isStarting}
          onClick={start}
        >
          {isStarting ? (
            <LoaderCircle className="animate-spin" aria-hidden />
          ) : (
            <Play className="fill-current" aria-hidden />
          )}
          התחלת הבחינה
        </Button>
      </div>
    </Card>
  );
}
