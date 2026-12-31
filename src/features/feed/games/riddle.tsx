"use client";

import { Lightbulb } from "lucide-react";
import * as React from "react";

import { Sprite } from "../sprite";
import { Choices } from "./choices";
import type { GameProps } from "./list";
import { sounds } from "./sounds";

const RIDDLES = 8;
const WORTH = [150, 110, 70, 40];

/** The fewer hints somebody needs, the more the answer is worth. */
export default function RiddleGame({ bank, run }: GameProps) {
  const [riddles] = React.useState(() =>
    bank.riddles.slice(0, RIDDLES).map((riddle) => ({ ...riddle, options: bank.options(riddle) })),
  );
  const [at, setAt] = React.useState(0);
  const [hints, setHints] = React.useState(1);
  const [picked, setPicked] = React.useState<string | null>(null);
  const riddle = riddles[at];
  const isMore = hints < riddle.hints.length && picked === null;

  React.useEffect(() => {
    run.ask(null);
    run.progress(at / RIDDLES);
  }, [run, at]);

  function pick(option: string) {
    if (picked !== null || run.isOver) return;
    setPicked(option);
    if (option === riddle.answer) {
      run.right(WORTH[hints - 1] ?? 40);
      sounds.good(run.streak);
    } else {
      sounds.bad();
      run.wrong({ question: riddle.hints.at(-1)!, answer: riddle.answer }, true);
    }
    window.setTimeout(
      () => {
        if (run.isOver) return;
        if (at + 1 >= RIDDLES) {
          run.progress(1);
          run.over();
          return;
        }
        setPicked(null);
        setHints(1);
        setAt(at + 1);
      },
      option === riddle.answer ? 1000 : 1900,
    );
  }

  return (
    <div className="game-body !pt-2">
      <div key={at} className="flex w-full max-w-md flex-col items-center gap-3">
        <div className="flex w-full items-center gap-3">
          <Sprite
            name={
              picked === null ? "obj/question" : picked === riddle.answer ? "obj/yes" : "obj/no"
            }
            className="riddle-art"
          />
          <p className="flex-1 text-3xl leading-tight font-black">מי אני?</p>
          <p className="rounded-full bg-[#ffd34d] px-3.5 py-1 font-black text-[#221600] tabular-nums">
            {WORTH[hints - 1]} נק׳
          </p>
        </div>
        <ol className="grid w-full gap-2" aria-live="polite">
          {riddle.hints.slice(0, picked === null ? hints : riddle.hints.length).map((hint) => (
            <li key={hint} className="riddle-hint">
              {hint}
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => {
            sounds.turn();
            setHints(hints + 1);
          }}
          disabled={!isMore}
          className="flex h-12 items-center gap-2 rounded-full bg-white/16 px-5 font-bold transition-opacity disabled:opacity-0"
        >
          <Lightbulb className="size-5 text-[#ffd34d]" aria-hidden />
          עוד רמז
        </button>
        <Choices options={riddle.options} answer={riddle.answer} picked={picked} onPick={pick} />
      </div>
    </div>
  );
}
