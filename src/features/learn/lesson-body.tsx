"use client";

import { ArrowLeft, Check, History, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import type { LessonContent, LessonDetails } from "@/types/domain";

import { AskDialog } from "./ask-dialog";
import { Block, LessonText } from "./lesson-block";
import { LessonProvider, useLesson } from "./lesson-context";
import { LessonOutline, type OutlineItem } from "./lesson-outline";
import { LessonQuiz } from "./lesson-quiz";
import { DistinctionTable, VisualFigure } from "./lesson-visuals";
import { LiveLesson } from "./live/live-lesson";
import { SelectionBar } from "./selection-bar";
import { useReadingPosition } from "./use-reading-position";

interface Part {
  id: string;
  title: string;
  /** Said when the lesson has nothing in this part, so that no part goes missing in silence. */
  empty: string | null;
  content: React.ReactNode;
}

export function LessonBody({
  details,
  chapterOf,
}: {
  details: LessonDetails & { content: LessonContent };
  /** The chapter of every lesson that this one links to. */
  chapterOf: Record<string, string>;
}) {
  return (
    <LessonProvider
      lessonId={details.lesson.id}
      sources={details.sources}
      initialMarks={details.marks}
      initialAnswers={details.answers}
    >
      <Reader details={details} chapterOf={chapterOf} />
      <SelectionBar />
      <AskDialog />
    </LessonProvider>
  );
}

function Reader({ details, chapterOf }: React.ComponentProps<typeof LessonBody>) {
  const { markError } = useLesson();
  const { lesson, content } = details;
  useReadingPosition(lesson.id);
  // A link to a paragraph arrives before the lesson does, so the browser finds nothing to scroll to.
  React.useEffect(() => {
    const timer = window.setTimeout(() =>
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView(),
    );
    return () => window.clearTimeout(timer);
  }, []);
  const parts = lessonParts(details, chapterOf);
  const outline: OutlineItem[] = parts
    .filter((part) => part.content)
    .map(({ id, title }) => ({ id, title }));

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_14rem] lg:gap-8">
      <div className="min-w-0 space-y-6">
        <LiveLesson details={details} />
        <h2 className="pt-2 text-xl font-bold">השיעור בכתב</h2>
        <ContinueReading details={details} />
        <LessonOutline items={outline} variant="menu" />
        <p className="text-sm leading-relaxed text-muted-foreground">
          כדי להדגיש מילים או לשאול עליהן, מסמנים אותן בטקסט.
        </p>
        {parts.map((part) =>
          part.content || part.empty ? (
            <Card key={part.id} className="p-5 sm:p-7">
              <section aria-labelledby={part.id}>
                <h2 id={part.id} className="mb-4 scroll-mt-24 text-xl font-bold">
                  {part.title}
                </h2>
                {part.content || (
                  <p className="leading-relaxed text-muted-foreground">{part.empty}</p>
                )}
              </section>
            </Card>
          ) : null,
        )}
        <Gaps gaps={content.gaps} />
        {markError && (
          <Notice
            variant="error"
            role="alert"
            className="sticky bottom-[calc(6rem+env(safe-area-inset-bottom))] z-30 lg:bottom-6"
          >
            הסימון לא נשמר. {markError}
          </Notice>
        )}
      </div>
      <LessonOutline items={outline} variant="side" />
    </div>
  );
}

function ContinueReading({ details }: { details: LessonDetails }) {
  const { lastBlockId, lesson } = details;
  const [dismissed, setDismissed] = React.useState(false);
  if (dismissed || !lastBlockId || lesson.position < 5 || lesson.position >= 100) return null;
  return (
    <div className="flex items-center gap-2 rounded-md bg-primary-soft py-1.5 ps-4 pe-1.5">
      <History className="size-[1.125rem] shrink-0 text-primary" aria-hidden />
      <button
        type="button"
        className="min-h-10 flex-1 text-start text-[0.9375rem] font-medium text-primary"
        onClick={() => {
          const block = document.getElementById(lastBlockId);
          // A rewritten lesson may not have the paragraph any more. The percent still helps.
          const blocks = document.querySelectorAll("[data-block]");
          const target = block ?? blocks[Math.floor(((blocks.length - 1) * lesson.position) / 100)];
          target?.scrollIntoView({ behavior: "smooth", block: "start" });
          setDismissed(true);
        }}
      >
        להמשיך מהמקום שבו עצרת ({lesson.position}%)
      </button>
      <button
        type="button"
        aria-label="סגירה"
        onClick={() => setDismissed(true)}
        className="grid size-10 place-items-center rounded-md text-primary hover:bg-card"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

function Gaps({ gaps }: { gaps: string[] }) {
  if (gaps.length === 0) return null;
  return (
    <section className="rounded-xl bg-warning-soft p-5 sm:p-7" aria-labelledby="gaps">
      <h2 id="gaps" className="flex items-center gap-2 text-lg font-semibold text-warning">
        <TriangleAlert className="size-5 shrink-0" aria-hidden />
        מה חסר בחומרים שלך
      </h2>
      <ul className="mt-3 list-disc space-y-1.5 ps-5 leading-relaxed">
        {gaps.map((gap) => (
          <li key={gap}>{gap}</li>
        ))}
      </ul>
      <Button asChild variant="outline" size="sm" className="mt-4">
        <Link href={routes.materials}>הוספת חומר</Link>
      </Button>
    </section>
  );
}

/** The parts of a lesson, always in the same order. */
function lessonParts(
  { lesson, content }: LessonDetails & { content: LessonContent },
  chapterOf: Record<string, string>,
): Part[] {
  const list = (items: React.ReactNode[], className = "space-y-5") =>
    items.length > 0 ? <div className={className}>{items}</div> : null;
  return [
    {
      id: "explanation",
      title: "הסבר מלא",
      empty: null,
      content: (
        <div className="space-y-8">
          {content.intro && <Block block={content.intro} className="text-lg" />}
          {content.sections.map((section, index) => (
            <section key={index} className="space-y-4">
              <h3 className="text-lg font-semibold">{section.title}</h3>
              {section.blocks.map((block) => (
                <Block key={block.id} block={block} />
              ))}
            </section>
          ))}
          {content.visuals.map((visual) => (
            <Block
              key={visual.id}
              block={visual}
              words={[visual.text, ...visual.items.map((i) => `${i.label}: ${i.detail}`)].join(
                "\n",
              )}
            >
              <VisualFigure visual={visual} />
            </Block>
          ))}
          {content.conflicts.map((conflict) => (
            <div key={conflict.id} className="rounded-md bg-warning-soft p-4">
              <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-warning">
                <TriangleAlert className="size-4 shrink-0" aria-hidden />
                סתירה בין המקורות שלך
              </h3>
              <Block block={conflict} />
            </div>
          ))}
        </div>
      ),
    },
    {
      id: "simple",
      title: "בפשטות",
      empty: "אין הסבר פשוט בשיעור הזה. אפשר לבקש אחד מה־AI ליד כל פסקה.",
      content: list(content.simple.map((block) => <Block key={block.id} block={block} />)),
    },
    {
      id: "definitions",
      title: "הגדרות",
      empty: "לא נמצאו הגדרות בחומרים שלך בנושא הזה.",
      content: list(
        content.definitions.map((item) => (
          <Block
            key={item.id}
            block={item}
            words={`${item.term}: ${item.text}`}
            className="rounded-none border-s-4 border-primary ps-4"
          >
            <h3 className="text-lg font-semibold text-primary">{item.term}</h3>
            <LessonText block={item} className="mt-1" />
          </Block>
        )),
        "space-y-6",
      ),
    },
    {
      id: "examples",
      title: "דוגמאות מהחיים",
      empty: "אין דוגמאות בשיעור הזה. אפשר לבקש אחת מה־AI ליד כל פסקה.",
      content: list(
        content.examples.map((item) => (
          <Block key={item.id} block={item} words={`${item.title}\n${item.text}`}>
            <h3 className="font-semibold">{item.title}</h3>
            <LessonText block={item} className="mt-1" />
          </Block>
        )),
        "space-y-6",
      ),
    },
    {
      id: "distinctions",
      title: "הבחנות חשובות",
      empty: "לא נמצאו בנושא הזה מושגים שקל לבלבל ביניהם.",
      content: list(
        content.distinctions.map((item) => (
          <Block
            key={item.id}
            block={item}
            words={[
              `${item.first} / ${item.second}`,
              ...item.rows.map((row) => `${row.aspect}: ${row.first} / ${row.second}`),
              item.text,
            ].join("\n")}
          >
            <DistinctionTable item={item} />
            <LessonText block={item} className="mt-3 font-medium" />
          </Block>
        )),
        "space-y-8",
      ),
    },
    {
      id: "connections",
      title: "קשרים למושגים אחרים",
      empty: "עוד לא נמצאו קשרים למושגים אחרים בחומרים שלך.",
      content: list(
        content.connections.map((item) => {
          const chapterId = item.lessonId ? chapterOf[item.lessonId] : undefined;
          return (
            <Block key={item.id} block={item} words={`${item.concept}: ${item.text}`}>
              <h3 className="font-semibold">
                {item.lessonId && chapterId ? (
                  <Link
                    href={routes.lesson(chapterId, item.lessonId)}
                    className="inline-flex min-h-10 items-center gap-1.5 text-primary hover:underline"
                  >
                    {item.concept}
                    <ArrowLeft className="size-4" aria-hidden />
                  </Link>
                ) : (
                  item.concept
                )}
              </h3>
              <LessonText block={item} className="mt-1" />
            </Block>
          );
        }),
        "space-y-6",
      ),
    },
    {
      id: "mistakes",
      title: "טעויות נפוצות",
      empty: "לא נמצאו טעויות נפוצות בנושא הזה.",
      content: list(
        content.mistakes.map((item) => (
          <Block key={item.id} block={item} words={`${item.mistake}\n${item.text}`}>
            <p className="flex gap-2.5 leading-relaxed">
              <X className="mt-1 size-4 shrink-0 text-destructive" aria-label="טעות" />
              <span>{item.mistake}</span>
            </p>
            <div className="mt-1.5 flex gap-2.5">
              <Check className="mt-1.5 size-4 shrink-0 text-success" aria-label="נכון" />
              <div className="min-w-0 flex-1">
                <LessonText block={item} className="font-medium" />
              </div>
            </div>
          </Block>
        )),
        "space-y-6",
      ),
    },
    {
      id: "exam",
      title: "שאלות בסגנון הבגרות",
      empty: "אין עדיין שאלות תרגול בנושא הזה.",
      content: content.examQuestions.length > 0 && (
        <div className="space-y-7">
          <p className="text-sm leading-relaxed text-muted-foreground">
            השאלות נכתבו על ידי ה־AI לתרגול, ולא נלקחו מבחינה אמיתית.
          </p>
          {content.examQuestions.map((item, index) => (
            <Block
              key={item.id}
              block={item}
              words={[item.text, ...item.criteria, item.answer].join("\n")}
            >
              <h3 className="text-sm font-semibold text-muted-foreground">שאלה {index + 1}</h3>
              <LessonText block={item} className="mt-1 font-medium" />
              <Reveal label="מה צריך להופיע בתשובה">
                <ul className="list-disc space-y-1 ps-5">
                  {item.criteria.map((criterion) => (
                    <li key={criterion}>{criterion}</li>
                  ))}
                </ul>
              </Reveal>
              <Reveal label="תשובה לדוגמה">
                <p className="whitespace-pre-line">{item.answer}</p>
              </Reveal>
            </Block>
          ))}
        </div>
      ),
    },
    {
      id: "key-points",
      title: "לזכור לבחינה",
      empty: null,
      content: list(
        content.keyPoints.map((block) => (
          <Block key={block.id} block={block} className="border-b pb-2 last:border-b-0 last:pb-0" />
        )),
        "space-y-4",
      ),
    },
    {
      id: "check",
      title: "בדיקת הבנה",
      empty: "אין עדיין בדיקת הבנה לשיעור הזה.",
      content: content.quiz.length > 0 && (
        <LessonQuiz lessonId={lesson.id} questions={content.quiz} bestScore={lesson.checkScore} />
      ),
    },
  ];
}

function Reveal({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="mt-2">
      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center rounded-md text-[0.9375rem] font-medium text-primary underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
        {label}
      </summary>
      <div className="rounded-md bg-secondary p-4 leading-relaxed">{children}</div>
    </details>
  );
}
