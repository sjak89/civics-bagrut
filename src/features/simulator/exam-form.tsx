"use client";

import { LoaderCircle, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";

import { MoreOptions } from "@/components/shared/more-options";
import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import type { ExamSettings } from "@/features/simulator/schemas";
import { useHydrated } from "@/hooks/use-hydrated";
import { callApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import type { ExamChapter } from "@/types/domain";

interface Option<T extends string> {
  value: T;
  title: string;
  text?: string;
}

const formats: Option<ExamSettings["format"]>[] = [
  { value: "full", title: "בחינה מלאה", text: "ארבעה פרקים, כמו בשאלון 34271" },
  { value: "short", title: "בחינה קצרה", text: "שלושה חלקים, בערך שעה" },
];
const styles: Option<ExamSettings["style"]>[] = [
  { value: "open", title: "שאלות פתוחות", text: "כמו בבחינה האמיתית" },
  { value: "mixed", title: "משולב", text: "גם שאלות סגורות" },
];
const difficulties: Option<ExamSettings["difficulty"]>[] = [
  { value: "varied", title: "מעורבת" },
  { value: "easy", title: "קלה" },
  { value: "medium", title: "בינונית" },
  { value: "hard", title: "קשה" },
];
const timings: Option<ExamSettings["timing"]>[] = [
  { value: "standard", title: "זמן רגיל" },
  { value: "extended", title: "תוספת רבע" },
  { value: "none", title: "בלי שעון" },
];

function titleOf<T extends string>(options: Option<T>[], value: T) {
  return options.find((option) => option.value === value)!.title;
}

export function ExamForm({ chapters }: { chapters: ExamChapter[] }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [settings, setSettings] = React.useState<ExamSettings>({
    format: "full",
    style: "open",
    difficulty: "varied",
    chapterIds: [],
    timing: "standard",
  });
  const [isWhole, setIsWhole] = React.useState(true);
  const [isSending, setIsSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const set = (values: Partial<ExamSettings>) =>
    setSettings((current) => ({ ...current, ...values }));
  const available = chapters.filter((chapter) => chapter.hasMaterial);
  const needsChapter = !isWhole && settings.chapterIds.length === 0;

  async function create() {
    setIsSending(true);
    setError(null);
    const result = await callApi<{ id: string }>("/api/exams", {
      body: { ...settings, chapterIds: isWhole ? [] : settings.chapterIds },
    });
    if (result.ok) {
      router.push(routes.exam(result.data.id));
      return;
    }
    setIsSending(false);
    setError(result.message);
  }

  return (
    <Card className="space-y-5 rounded-2xl p-4 sm:space-y-7 sm:p-7">
      <h2 className="text-xl font-semibold">בחינה חדשה</h2>
      <div className="grid grid-cols-1 gap-5 sm:gap-7 lg:grid-cols-2">
        <Choices
          legend="אורך"
          name="format"
          options={formats}
          value={settings.format}
          onChange={(format) => set({ format })}
        />
        <Choices
          legend="סוג השאלות"
          name="style"
          options={styles}
          value={settings.style}
          onChange={(style) => set({ style })}
        />
      </div>

      <MoreOptions
        title="רמה, זמן וחומר"
        detail={[
          `רמה ${titleOf(difficulties, settings.difficulty)}`,
          titleOf(timings, settings.timing),
          isWhole ? "כל החומר" : "נושאים מסוימים",
        ].join(" · ")}
      >
        <div className="space-y-5 px-4 pt-2 pb-4 sm:space-y-7">
          <div className="grid grid-cols-1 gap-5 sm:gap-7 lg:grid-cols-2">
            <Choices
              legend="רמת קושי"
              name="difficulty"
              options={difficulties}
              value={settings.difficulty}
              onChange={(difficulty) => set({ difficulty })}
            />
            <Choices
              legend="זמן"
              name="timing"
              options={timings}
              value={settings.timing}
              onChange={(timing) => set({ timing })}
            />
          </div>
          <div>
            <Choices
              legend="החומר"
              name="scope"
              options={[
                { value: "all", title: "כל החומר" },
                { value: "some", title: "נושאים מסוימים" },
              ]}
              value={isWhole ? "all" : "some"}
              onChange={(value) => setIsWhole(value === "all")}
            />
            {!isWhole && (
              <fieldset className="mt-4">
                <legend className="sr-only">נושאים לבחינה</legend>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {available.map((chapter) => {
                    const checked = settings.chapterIds.includes(chapter.id);
                    return (
                      <li key={chapter.id}>
                        <label
                          className={cn(
                            "flex min-h-12 cursor-pointer items-center gap-3 rounded-md border px-3.5 py-2 leading-snug transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                            checked ? "border-primary bg-primary-soft" : "hover:bg-accent",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              set({
                                chapterIds: checked
                                  ? settings.chapterIds.filter((id) => id !== chapter.id)
                                  : [...settings.chapterIds, chapter.id],
                              })
                            }
                            className="size-4.5 shrink-0 accent-primary outline-none"
                          />
                          {chapter.title}
                        </label>
                      </li>
                    );
                  })}
                </ul>
                {available.length < chapters.length && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    מופיעים רק נושאים שיש עליהם מידע בחומרים שלך.
                  </p>
                )}
              </fieldset>
            )}
          </div>
        </div>
      </MoreOptions>

      {error && (
        <Notice variant="error" role="alert">
          {error}
        </Notice>
      )}
      <Button
        size="lg"
        variant="ai"
        className="w-full sm:w-auto"
        disabled={!hydrated || isSending || needsChapter}
        onClick={create}
      >
        {isSending ? (
          <LoaderCircle className="animate-spin" aria-hidden />
        ) : (
          <Sparkles aria-hidden />
        )}
        יצירת בחינה
      </Button>
      <p className="text-[0.8125rem] leading-relaxed text-muted-foreground lg:hidden">
        השאלות נכתבות על ידי AI מהחומרים שלך. זאת בחינת תרגול, לא בחינה רשמית.
      </p>
    </Card>
  );
}

function Choices<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2.5 font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "flex min-h-11 cursor-pointer flex-col justify-center rounded-md border px-3.5 py-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring sm:px-4",
              option.text && "min-w-[calc(50%-0.25rem)] flex-1",
              option.value === value
                ? "border-primary bg-primary-soft text-primary"
                : "hover:bg-accent",
            )}
          >
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            <span className="font-medium">{option.title}</span>
            {option.text && (
              <span className="mt-0.5 text-sm text-muted-foreground">{option.text}</span>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
