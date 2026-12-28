"use client";

import { Bookmark, MessageCircleQuestion, Sparkles } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Quote, SourceLink } from "@/features/materials/source-link";
import { cn } from "@/lib/utils";
import type { KnowledgeSource, LessonBlock } from "@/types/domain";

import { useLesson } from "./lesson-context";
import { MAX_MARK_LENGTH } from "./schemas";

/**
 * A place in the lesson, with everything that can be done with it: open the source,
 * keep a bookmark and ask the AI. `words` is the full text when it is more than `block.text`.
 */
export function Block({
  block,
  words = block.text,
  className,
  children,
}: {
  block: LessonBlock;
  words?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const { answers, setAsking } = useLesson();
  const count = answers.filter((answer) => answer.blockId === block.id).length;
  return (
    <div
      id={block.id}
      data-block={block.id}
      className={cn("scroll-mt-24 rounded-md target:bg-primary-soft/60", className)}
    >
      {children ?? <LessonText block={block} />}
      <div className="mt-1 flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <Origin factIds={block.factIds} />
        </div>
        <button
          type="button"
          onClick={() => setAsking({ blockId: block.id, paragraph: words })}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm text-ai transition-colors hover:bg-ai-soft"
        >
          <MessageCircleQuestion className="size-[1.125rem]" aria-hidden />
          <span className="max-sm:sr-only">שאלה ל־AI</span>
          {count > 0 && (
            <span className="font-semibold tabular-nums">
              {count}
              <span className="sr-only"> תשובות שמורות</span>
            </span>
          )}
        </button>
        <BookmarkButton blockId={block.id} text={words} />
      </div>
    </div>
  );
}

function BookmarkButton({ blockId, text }: { blockId: string; text: string }) {
  const { marks, addMark, removeMark } = useLesson();
  const saved = marks.find((mark) => mark.kind === "bookmark" && mark.blockId === blockId);
  return (
    <button
      type="button"
      aria-pressed={Boolean(saved)}
      aria-label="סימנייה"
      onClick={() =>
        saved ? removeMark(saved) : addMark("bookmark", blockId, text.slice(0, MAX_MARK_LENGTH))
      }
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-md transition-colors hover:bg-accent",
        saved ? "text-primary" : "text-muted-foreground",
      )}
    >
      <Bookmark className={cn("size-[1.125rem]", saved && "fill-current")} aria-hidden />
    </button>
  );
}

/** Says whether a text comes from the student's documents, and opens the place in them. */
function Origin({ factIds }: { factIds: string[] }) {
  const { sources } = useLesson();
  const found = factIds.flatMap((id) => sources[id] ?? []);
  if (factIds.length === 0) {
    return (
      <Badge variant="ai" className="my-2">
        <Sparkles aria-hidden />
        <span>
          נכתב על ידי ה־AI<span className="max-sm:hidden">, לא מהחומרים שלך</span>
        </span>
      </Badge>
    );
  }
  if (found.length === 0) {
    return <Badge className="my-2">הקובץ של המקור נמחק</Badge>;
  }
  return <SourceDetails sources={found} />;
}

export function SourceDetails({ sources }: { sources: KnowledgeSource[] }) {
  const [first] = sources;
  if (sources.length === 1) {
    return (
      <div className="flex flex-wrap items-start gap-x-4">
        <SourceLink {...first} />
        <Quote label="הציטוט">{first.quote}</Quote>
      </div>
    );
  }
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-md text-sm font-medium text-primary underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
        {sources.length} מקורות בחומרים שלך
      </summary>
      <ul className="border-s-2 border-input ps-3">
        {sources.map((source) => (
          <li key={source.factId} className="flex flex-wrap items-start gap-x-4">
            <SourceLink {...source} />
            <Quote label="הציטוט">{source.quote}</Quote>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The main text of a block, with the student's highlights in it. */
export function LessonText({ block, className }: { block: LessonBlock; className?: string }) {
  const { marks, removeMark } = useLesson();
  const highlights = marks.filter((mark) => mark.kind === "highlight" && mark.blockId === block.id);

  const places = highlights
    .map((mark) => ({ mark, start: block.text.indexOf(mark.text) }))
    .filter((place) => place.start >= 0)
    .sort((a, b) => a.start - b.start || b.mark.text.length - a.mark.text.length);
  const parts: React.ReactNode[] = [];
  let end = 0;
  for (const { mark, start } of places) {
    const from = Math.max(start, end);
    const to = start + mark.text.length;
    if (to <= end) continue; // Inside another highlight.
    parts.push(block.text.slice(end, from));
    parts.push(
      <mark key={mark.id} className="rounded-sm bg-[#ffe58a] text-navy">
        {block.text.slice(from, to)}
      </mark>,
    );
    end = to;
  }
  parts.push(block.text.slice(end));

  return (
    <>
      <p
        data-text={block.id}
        className={cn("leading-[1.8] whitespace-pre-line selectable", className)}
      >
        {parts}
      </p>
      {places.length > 0 && (
        <ul className="mt-1 flex flex-wrap gap-x-4">
          {places.map(({ mark }) => (
            <li key={mark.id} className="max-w-full">
              <button
                type="button"
                onClick={() => removeMark(mark)}
                className="inline-flex min-h-11 max-w-full items-center text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                <span className="truncate">
                  הסרת ההדגשה ״{mark.text.slice(0, 24)}
                  {mark.text.length > 24 && "…"}״
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
