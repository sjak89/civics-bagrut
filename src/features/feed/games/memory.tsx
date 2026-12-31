"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import type { GameProps } from "./list";
import { sounds } from "./sounds";

const PAIRS = 6;
const LOOK_MS = 1300;

interface Card {
  id: string;
  pair: number;
  text: string;
  isWord: boolean;
}

/** Twelve cards, face down. A word and what it means are a pair. */
export default function MemoryGame({ bank, run }: GameProps) {
  const [pairs] = React.useState(() => bank.pairs.slice(0, PAIRS));
  const [cards] = React.useState(() =>
    bank.mix(
      pairs.flatMap(({ word, meaning }, pair): Card[] => [
        { id: `w${pair}`, pair, text: word, isWord: true },
        { id: `m${pair}`, pair, text: meaning, isWord: false },
      ]),
    ),
  );
  const [open, setOpen] = React.useState<string[]>([]);
  const [found, setFound] = React.useState<number[]>([]);
  const [isWrong, setWrong] = React.useState(false);
  const misses = React.useRef(0);
  const timer = React.useRef(0);

  React.useEffect(() => {
    run.ask("מצאו את המושג ואת המשמעות שלו");
    return () => window.clearTimeout(timer.current);
  }, [run]);

  function turn(card: Card) {
    if (open.includes(card.id) || found.includes(card.pair) || run.isOver) return;
    if (open.length === 2) {
      // Somebody who is quick does not wait for the cards to turn back.
      if (!isWrong) return;
      window.clearTimeout(timer.current);
      setWrong(false);
      setOpen([card.id]);
      sounds.turn();
      return;
    }
    sounds.turn();
    const now = [...open, card.id];
    setOpen(now);
    if (now.length < 2) return;
    const first = cards.find(({ id }) => id === now[0])!;
    if (first.pair === card.pair) {
      const all = [...found, card.pair];
      timer.current = window.setTimeout(() => {
        run.right(100);
        sounds.good(run.streak);
        setFound(all);
        setOpen([]);
        run.progress(all.length / PAIRS);
        pairs
          .filter((_, index) => index === card.pair)
          .forEach(({ word, meaning }) => run.note({ question: word, answer: meaning }));
        if (all.length === PAIRS) {
          // The fewer the tries, the more there is on top.
          run.bonus(Math.max(0, 300 - misses.current * 25));
          run.over();
        }
      }, 380);
    } else {
      misses.current++;
      setWrong(true);
      run.wrong();
      sounds.hit();
      timer.current = window.setTimeout(() => {
        setOpen([]);
        setWrong(false);
      }, LOOK_MS);
    }
  }

  return (
    <div className="game-body !pt-20">
      <div className="grid h-full max-h-[44rem] w-full max-w-md grid-cols-3 grid-rows-4 gap-2.5">
        {cards.map((card, index) => {
          const isFound = found.includes(card.pair);
          const isOpen = isFound || open.includes(card.id);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => turn(card)}
              aria-label={isOpen ? card.text : `קלף ${index + 1}, הפוך`}
              className={cn("memory-card", isOpen && "is-open", isFound && "is-found")}
              data-wrong={isWrong && open.includes(card.id)}
              style={
                {
                  "--hue": (card.pair * 360) / PAIRS + 20,
                  animationDelay: `${index * 45}ms`,
                } as React.CSSProperties
              }
            >
              <span className="memory-back" aria-hidden>
                ?
              </span>
              <span className="memory-face" data-word={card.isWord} aria-hidden>
                {card.text}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
