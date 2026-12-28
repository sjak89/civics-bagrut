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
    <Card className="p-5 sm:p-8">
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-start">
        <ExaminerAvatar active={isPreparing} />
        <div>
          <h2 className="text-2xl font-bold">בחינה חדשה</h2>
          <p className="mt-2 max-w-[58ch] leading-relaxed text-muted-foreground">
            כל השאלות לקוחות מבחינות בגרות קודמות באזרחות. הבוחן שואל בקול, ועונים לו בקול או בכתב.
            הציון נקבע לפי נקודות המחוון של משרד החינוך, ובסוף מקבלים דוח מפורט.
          </p>
        </div>
      </div>

      <fieldset className="mt-7" disabled={isPreparing}>
        <legend className="font-semibold">אורך הבחינה</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {Object.values(oralExamModes).map((option) => (
            <label
              key={option.id}
              className={cn(
                "cursor-pointer rounded-lg border-2 p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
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
              <span className="font-semibold">{option.title}</span>
              <span className="mt-1 flex items-center gap-1.5 text-sm font-medium text-ai">
                <Clock className="size-4" aria-hidden />
                {option.length}
              </span>
              <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                {option.description}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6" disabled={isPreparing}>
        <legend className="font-semibold">עזרה בזמן הבחינה</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {helpOptions.map(({ icon: Icon, ...option }) => (
            <label
              key={option.title}
              className={cn(
                "flex cursor-pointer gap-3 rounded-lg border-2 p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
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
              <Icon className="mt-0.5 size-5 shrink-0 text-ai" aria-hidden />
              <span>
                <span className="font-semibold">{option.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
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
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button variant="ai" size="lg" onClick={start} disabled={isPreparing}>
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
      <p className="mt-6 border-t pt-4 text-sm leading-relaxed text-muted-foreground">
        הציון הוא הערכה של AI לצורך תרגול, ולא ציון רשמי של משרד החינוך. הקול נשלח ל־Google, וגם
        עוזר לה לשפר את המוצרים שלה, ולכן לא כדאי לומר פרטים אישיים. אצלנו נשמר רק התמלול.
      </p>
    </Card>
  );
}
