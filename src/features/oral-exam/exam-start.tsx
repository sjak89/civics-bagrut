"use client";

import { Clock, LoaderCircle, Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { ExaminerAvatar } from "@/features/oral-exam/examiner-avatar";
import { oralExamModes } from "@/features/oral-exam/modes";
import { callApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import type { OralExamMode } from "@/types/domain";

/** Chooses the length of a new examination, and has its questions prepared. */
export function ExamStart({ hasMaterial }: { hasMaterial: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<OralExamMode>("standard");
  const [isPreparing, setIsPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setError(null);
    setIsPreparing(true);
    const result = await callApi<{ id: string }>("/api/oral-exam", { body: { mode } });
    if (result.ok) {
      router.push(routes.oralExamination(result.data.id));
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
            הבוחן שואל בקול, ועונים לו בקול במיקרופון. השאלות נכתבות מהחומרים שלך ומשתנות לפי
            התשובות. בסוף מקבלים ציון תרגול ודוח מפורט. אפשר גם לענות בכתב.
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

      {error && (
        <Notice variant="error" role="alert" className="mt-5">
          {error}
        </Notice>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button variant="ai" size="lg" onClick={start} disabled={isPreparing || !hasMaterial}>
          {isPreparing ? (
            <LoaderCircle className="animate-spin" aria-hidden />
          ) : (
            <Mic aria-hidden />
          )}
          {isPreparing ? "מכינים את השאלות" : "הכנת הבחינה"}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {isPreparing
            ? "השאלות נכתבות מהחומרים שלך. זה לוקח עד דקה או שתיים."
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
