"use client";

import {
  BookOpen,
  FileText,
  Layers,
  LoaderCircle,
  PencilLine,
  RotateCcw,
  Scale,
  SpellCheck,
  Target,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import * as React from "react";

import Link from "@/components/shared/link";
import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useStartRound } from "@/features/practice/use-start-round";
import { cn } from "@/lib/utils";
import type { Recommendation, RecommendationKind } from "@/types/domain";

const icons: Record<RecommendationKind, LucideIcon> = {
  review: Target,
  apply: Scale,
  open: PencilLine,
  mistakes: RotateCcw,
  flashcards: Layers,
  rubric: SpellCheck,
  lesson: BookOpen,
  decline: TrendingDown,
  exam: FileText,
  progress: TrendingUp,
};

/** On a phone the rest opens with a press. */
const SHOWN = 3;

/** What to do next, each with the saved results that it follows from. */
export function RecommendationList({ items }: { items: Recommendation[] }) {
  const [showsAll, setShowsAll] = React.useState(false);
  const { start, starting, isBusy, error } = useStartRound();
  return (
    <div className="space-y-3">
      <Card>
        <ul className="divide-y">
          {items.map((item, index) => {
            const Icon = icons[item.kind];
            const { action } = item;
            const isStarting = starting === item.id;
            return (
              <li
                key={item.id}
                className={cn(
                  "flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-6",
                  index >= SHOWN && !showsAll && "max-sm:hidden",
                )}
              >
                <span className="flex min-w-0 flex-1 items-start gap-3.5">
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary",
                      item.kind === "progress" && "bg-success-soft text-success",
                      item.kind === "decline" && "bg-warning-soft text-warning",
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block leading-snug font-semibold wrap-anywhere">
                      {item.title}
                    </span>
                    <span
                      className="mt-1 block text-sm leading-relaxed text-muted-foreground"
                      aria-live="polite"
                    >
                      {isStarting ? "מכינים את השאלות, זה יכול לקחת עד דקה." : item.reason}
                    </span>
                  </span>
                </span>
                {action?.type === "link" && (
                  <Button asChild variant="secondary" className="w-full sm:w-auto">
                    <Link href={action.href} aria-label={`${item.actionLabel}: ${item.title}`}>
                      {item.actionLabel}
                    </Link>
                  </Button>
                )}
                {action?.type === "round" && (
                  <Button
                    variant="secondary"
                    className="w-full sm:w-auto"
                    disabled={isBusy}
                    aria-label={`${item.actionLabel}: ${item.title}`}
                    onClick={() => start(item.id, action.input)}
                  >
                    {isStarting && <LoaderCircle className="animate-spin" aria-hidden />}
                    {item.actionLabel}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        {items.length > SHOWN && !showsAll && (
          <button
            type="button"
            onClick={() => setShowsAll(true)}
            className="min-h-13 w-full border-t text-[0.9375rem] font-medium text-primary sm:hidden"
          >
            {items.length - SHOWN === 1 ? "עוד המלצה אחת" : `עוד ${items.length - SHOWN} המלצות`}
          </button>
        )}
      </Card>
      {error && (
        <Notice variant="error" role="alert">
          {error}
        </Notice>
      )}
    </div>
  );
}
