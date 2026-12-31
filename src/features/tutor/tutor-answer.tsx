"use client";

import { FileSearch, Lightbulb, PencilLine, Sparkles } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SourceLink } from "@/features/materials/source-link";
import { cn } from "@/lib/utils";
import type { TutorPart, TutorPartKind, TutorSource } from "@/types/domain";

import { RichText } from "./rich-text";

const labels: Partial<
  Record<TutorPartKind, { text: string; icon: typeof Sparkles; className: string }>
> = {
  extra: {
    text: "תוספת של המורה, לא מהחומרים שלך",
    icon: Sparkles,
    className: "border-s-2 border-ai/35 ps-4",
  },
  missing: {
    text: "מה שלא מופיע בחומרים שלך",
    icon: FileSearch,
    className: "rounded-md bg-warning-soft px-4 py-3 [&_[data-slot=badge]]:text-warning",
  },
  hint: { text: "רמז", icon: Lightbulb, className: "rounded-md bg-ai-soft px-4 py-3" },
  question: {
    text: "עכשיו תורך",
    icon: PencilLine,
    className: "rounded-md border border-primary/30 bg-primary-soft/50 px-4 py-3",
  },
};

/** An answer of the tutor. Every part says whether it comes from the student's documents. */
export function TutorAnswer({ parts, sources }: { parts: TutorPart[]; sources: TutorSource[] }) {
  const renderSource = (number: number) => {
    const source = sources.find((item) => item.number === number);
    if (!source) return null;
    return (
      <>
        {/* A word joiner: the number stays on the line of the word before it. */}
        {"\u2060"}
        <SourceNumber source={source} />
      </>
    );
  };
  return (
    <div className="space-y-4">
      {parts.map((part, index) => {
        const label = labels[part.kind];
        return (
          <div key={index} data-part={part.kind} className={label?.className}>
            {label && (
              <Badge variant="ai" className="mb-1.5 bg-transparent px-0">
                <label.icon aria-hidden />
                {label.text}
              </Badge>
            )}
            <RichText text={part.text} renderSource={renderSource} />
          </div>
        );
      })}
    </div>
  );
}

function SourceNumber({ source }: { source: TutorSource }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={`מקור ${source.number}`}
        // The area for a finger is larger than the number itself.
        className="relative ms-1 inline-grid h-5 min-w-5 place-items-center rounded-full bg-primary-soft px-1 align-[0.1em] text-xs leading-none font-semibold text-primary tabular-nums after:absolute after:-inset-2.5 hover:bg-primary/25"
      >
        {source.number}
      </PopoverTrigger>
      <PopoverContent align="center" className="overflow-hidden">
        <div className="max-h-80 overflow-y-auto p-4 pe-13">
          <SourcePlaces source={source} />
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SourcePlaces({ source }: { source: TutorSource }) {
  if (source.places.length === 0) {
    return <p className="text-sm text-muted-foreground">הקובץ של המקור הזה נמחק.</p>;
  }
  return (
    <ul className="space-y-3">
      {source.places.map((place) => (
        <li key={place.factId}>
          <SourceLink {...place} />
          <blockquote className="border-s-2 border-input ps-3 text-sm leading-relaxed text-muted-foreground">
            {place.quote}
          </blockquote>
        </li>
      ))}
    </ul>
  );
}

/** All sources of an answer in one place, closed until asked for. */
export function SourceList({ sources, className }: { sources: TutorSource[]; className?: string }) {
  if (sources.length === 0) return null;
  return (
    <details className={cn("text-sm", className)}>
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-md font-medium text-primary underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
        {sources.length === 1 ? "מקור אחד בחומרים שלך" : `${sources.length} מקורות בחומרים שלך`}
      </summary>
      <ol className="space-y-3 pt-1">
        {sources.map((source) => (
          <li key={source.number} className="flex gap-3">
            <span className="mt-2.5 grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary-soft px-1 text-xs font-semibold text-primary tabular-nums">
              {source.number}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <SourcePlaces source={source} />
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
