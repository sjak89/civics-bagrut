"use client";

import {
  ArrowLeft,
  Dumbbell,
  Layers,
  LoaderCircle,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import * as React from "react";

import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { RoundInput } from "@/features/practice/schemas";
import { useStartRound } from "@/features/practice/use-start-round";
import { countLabel, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PracticeOverview, RecurringMistake } from "@/types/domain";

interface FocusRound {
  name: string;
  title: string;
  text: string;
  count: number;
  icon: LucideIcon;
  hue: number;
  input: RoundInput;
}

const NEW_CARDS = 10;

/**
 * Rounds that the app suggests from what the student did so far. On a phone, one that has nothing
 * in it yet is left out.
 */
export function FocusRounds({
  cards,
  mistakes,
  weakTopics,
  hasMaterial,
}: Pick<PracticeOverview, "cards" | "mistakes" | "weakTopics" | "hasMaterial">) {
  const { start, starting, isBusy, error } = useStartRound();
  const base = { difficulty: null, count: 10 };
  // The first round makes the cards of a new student.
  const isNew = cards.total === 0 && hasMaterial;
  const ready = isNew ? NEW_CARDS : cards.due + Math.min(cards.fresh, NEW_CARDS);
  const rounds: FocusRound[] = [
    {
      name: "cards",
      title: "כרטיסיות להיום",
      text:
        cards.total === 0
          ? isNew
            ? "המושגים מהחומרים שלך"
            : "ייווצרו מההגדרות בחומרים שלך"
          : ready > 0
            ? `${cards.due} לחזרה, ${cards.fresh} חדשות`
            : `החזרה הבאה: ${formatDate(cards.nextDueAt!)}`,
      count: ready,
      icon: Layers,
      hue: 255,
      input: { ...base, mode: "flashcards", focus: "all", count: Math.min(20, Math.max(1, ready)) },
    },
    {
      name: "mistakes",
      title: "תיקון טעויות",
      text:
        mistakes > 0
          ? `${countLabel(mistakes, "שאלה אחת שעוד לא נענתה", "שאלות שעוד לא נענו")} נכון`
          : "אין טעויות שמחכות לתיקון",
      count: mistakes,
      icon: RotateCcw,
      hue: 30,
      input: { ...base, mode: "mixed", focus: "mistakes" },
    },
    {
      name: "weak",
      title: "חיזוק נושאים חלשים",
      text:
        weakTopics > 0
          ? `${countLabel(weakTopics, "נושא אחד", "נושאים")} עם ציון נמוך מ־70`
          : "יופיעו אחרי כמה תשובות",
      count: weakTopics,
      icon: Dumbbell,
      hue: 330,
      input: { ...base, mode: "mixed", focus: "weak" },
    },
  ];
  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-3 lg:gap-5">
        {rounds.map(({ name, title, text, count, icon: Icon, hue, input }) => (
          <li key={name} className={count === 0 ? "max-md:hidden" : undefined}>
            <button
              type="button"
              disabled={isBusy || count === 0}
              onClick={() => start(name, input)}
              style={{ "--hue": hue } as React.CSSProperties}
              className={cn(
                "group relative isolate flex h-full min-h-18 w-full items-center gap-3.5 overflow-hidden rounded-2xl px-4 py-3 text-start shadow-lift transition-[scale,filter] duration-300 ease-spring enabled:hover:brightness-110 enabled:active:scale-[0.96] md:min-h-44 md:flex-col md:items-start md:p-5",
                count > 0 ? "text-white poster" : "bg-card/75 text-muted-foreground",
              )}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-[32%] bg-white/20">
                {starting === name ? (
                  <LoaderCircle className="size-5 animate-spin" aria-hidden />
                ) : (
                  <Icon className="size-5" aria-hidden />
                )}
              </span>
              <span className="min-w-0 flex-1 md:flex-none">
                <span className="block leading-snug font-bold md:text-lg">{title}</span>
                <span className="mt-0.5 block text-sm opacity-90">{text}</span>
              </span>
              {count > 0 && (
                <ArrowLeft className="size-5 shrink-0 md:absolute md:end-5 md:top-8" aria-hidden />
              )}
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <Notice variant="error" role="alert">
          {error}
        </Notice>
      )}
    </div>
  );
}

/** Topics that went wrong more than once, each with a round of its own. */
export function RecurringMistakes({ items }: { items: RecurringMistake[] }) {
  const { start, starting, isBusy, error } = useStartRound();
  return (
    <Card className="divide-y">
      {items.map((item) => {
        const name = `${item.chapterId} ${item.topic}`;
        return (
          <div key={name} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:px-6">
            <div className="min-w-0 flex-1 basis-48">
              <p className="font-semibold">{item.topic}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {item.chapterTitle}. {item.wrongAnswers} טעויות ב־{item.answers} תשובות
              </p>
            </div>
            <Badge variant={item.recentScore < 50 ? "destructive" : "warning"}>
              ציון אחרון {item.recentScore}
            </Badge>
            <Button
              size="sm"
              variant="soft"
              disabled={isBusy}
              aria-label={`תרגול ${item.topic}`}
              onClick={() =>
                start(name, {
                  mode: "mixed",
                  focus: "weak",
                  chapterId: item.chapterId,
                  topic: item.topic,
                  difficulty: null,
                  count: 5,
                })
              }
            >
              {starting === name && <LoaderCircle className="animate-spin" aria-hidden />}
              תרגול
            </Button>
          </div>
        );
      })}
      {error && (
        <Notice variant="error" role="alert" className="rounded-none">
          {error}
        </Notice>
      )}
    </Card>
  );
}
