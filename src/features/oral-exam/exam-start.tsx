"use client";

import { Clock, GraduationCap, Lightbulb, LoaderCircle, Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { ExaminerAvatar } from "@/features/oral-exam/examiner-avatar";
import { oralExamModes } from "@/features/oral-exam/modes";
import { callApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import type { OralExamMode } from "@/types/domain";

const helpOptions = [
  {
    withHelp: false,
    icon: GraduationCap,
    title: "בלי עזרת תשובות",
    description: "כמו בבחינה אמיתית. את התשובות רואים רק בדוח שבסוף.",
  },
  {
    withHelp: true,
    icon: Lightbulb,
    title: "עם עזרת תשובות",
    description: "ליד כל שאלה יש כפתור ״הסבר לי את התשובה״, למי שלומד תוך כדי.",
  },
];

/** Opening an examination takes about two seconds. */
const START_TIMEOUT_MS = 7000;
const OPEN_TIMEOUT_MS = 6000;

/** Chooses the length of a new examination and whether it has help, and opens it. */
export function ExamStart() {
  const router = useRouter();
  const [mode, setMode] = useState<OralExamMode>("standard");
  const [withHelp, setWithHelp] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const opening = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (opening.current !== null) window.clearTimeout(opening.current);
    },
    [],
  );

  async function start() {
    setError(null);
    setIsPreparing(true);
    const send = (isRetry: boolean) =>
      callApi<{ id: string }>("/api/oral-exam", {
        body: { mode, withHelp, isRetry },
        timeoutMs: START_TIMEOUT_MS,
      });
    let result = await send(false);
    if (!result.ok && (result.status === 0 || result.status >= 500)) result = await send(true);
    if (result.ok) {
      const path = routes.oralExamination(result.data.id);
      router.push(path);
      // On a bad connection the change of screens can get stuck. A full load starts it afresh.
      opening.current = window.setTimeout(() => window.location.assign(path), OPEN_TIMEOUT_MS);
      return;
    }
    setIsPreparing(false);
    setError(result.message);
  }

  return (
    <Card className="p-4 sm:p-8">
      <div className="flex items-center gap-4 sm:gap-5">
        <ExaminerAvatar active={isPreparing} />
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">בחינה חדשה</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground sm:hidden">
            שאלות מבחינות בגרות קודמות. עונים בקול או בכתב, ובסוף מקבלים ציון ודוח.
          </p>
          <p className="mt-2 max-w-[58ch] leading-relaxed text-muted-foreground max-sm:hidden">
            כל השאלות לקוחות מבחינות בגרות קודמות באזרחות. הבוחן שואל בקול, ועונים לו בקול או בכתב.
            הציון נקבע לפי נקודות המחוון של משרד החינוך, ובסוף מקבלים דוח מפורט.
          </p>
        </div>
      </div>

      <fieldset className="mt-5 sm:mt-7" disabled={isPreparing}>
        <legend className="font-semibold">אורך הבחינה</legend>
        <div className="mt-2 grid grid-cols-3 gap-2 sm:mt-3 sm:gap-3">
          {Object.values(oralExamModes).map((option) => (
            <label
              key={option.id}
              className={cn(
                "cursor-pointer rounded-lg border-2 px-2 py-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring max-sm:text-center sm:p-4",
                mode === option.id ? "border-ai bg-ai-soft" : "border-border hover:bg-accent",
              )}
            >
              <input
                type="radio"
                name="mode"
                value={option.id}
                checked={mode === option.id}
                onChange={() => setMode(option.id)}
                className="sr-only"
              />
              <span className="font-semibold max-sm:text-[0.9375rem]">{option.title}</span>
              <span className="mt-1 flex items-center justify-center gap-1.5 text-[0.8125rem] font-medium text-ai sm:justify-start sm:text-sm">
                <Clock className="size-4 max-sm:hidden" aria-hidden />
                {option.length}
              </span>
              <span className="mt-2 block text-sm leading-relaxed text-muted-foreground max-sm:sr-only">
                {option.description}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-4 sm:mt-6" disabled={isPreparing}>
        <legend className="font-semibold">עזרה בזמן הבחינה</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-3 sm:gap-3">
          {helpOptions.map(({ icon: Icon, ...option }) => (
            <label
              key={option.title}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-lg border-2 px-3 py-2.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring sm:items-start sm:gap-3 sm:p-4",
                withHelp === option.withHelp
                  ? "border-ai bg-ai-soft"
                  : "border-border hover:bg-accent",
              )}
            >
              <input
                type="radio"
                name="help"
                checked={withHelp === option.withHelp}
                onChange={() => setWithHelp(option.withHelp)}
                className="sr-only"
              />
              <Icon className="size-5 shrink-0 text-ai sm:mt-0.5" aria-hidden />
              <span>
                <span className="block leading-snug font-semibold max-sm:text-[0.9375rem]">
                  {option.title}
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground max-sm:sr-only">
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <Notice variant="error" role="alert" className="mt-5">
          {error}
        </Notice>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 sm:mt-6">
        <Button
          variant="ai"
          size="lg"
          className="w-full sm:w-auto"
          onClick={start}
          disabled={isPreparing}
        >
          {isPreparing ? (
            <LoaderCircle className="animate-spin" aria-hidden />
          ) : (
            <Mic aria-hidden />
          )}
          {isPreparing ? "פותחים את הבחינה" : "הכנת הבחינה"}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {isPreparing
            ? "בוחרים שאלות מבחינות קודמות."
            : "השעון יתחיל רק אחרי לחיצה נוספת, במסך הבחינה."}
        </p>
      </div>
      <p className="mt-4 border-t pt-3 text-[0.8125rem] leading-relaxed text-muted-foreground sm:mt-6 sm:pt-4 sm:text-sm">
        הציון הוא הערכה של AI לצורך תרגול, ולא ציון רשמי של משרד החינוך. הקול נשלח ל־Google, וגם
        עוזר לה לשפר את המוצרים שלה, ולכן לא כדאי לומר פרטים אישיים. אצלנו נשמר רק התמלול.
      </p>
    </Card>
  );
}
