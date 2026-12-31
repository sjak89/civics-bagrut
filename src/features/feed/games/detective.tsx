"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { Sprite } from "../sprite";
import { Choices } from "./choices";
import type { GameProps } from "./list";
import { sounds } from "./sounds";

const CASES = 9;

/** One word in a sentence is a lie. First it is found, and then it is put right. */
export default function DetectiveGame({ bank, run }: GameProps) {
  const [cases] = React.useState(() =>
    bank.mistakes.slice(0, CASES).map((item) => ({
      ...item,
      options: bank.options(item, 3),
      words: [
        ...item.before.trim().split(" ").filter(Boolean),
        { wrong: item.wrong },
        ...item.after.trim().split(" ").filter(Boolean),
      ],
    })),
  );
  const [at, setAt] = React.useState(0);
  const [cleared, setCleared] = React.useState<number[]>([]);
  const [isFound, setFound] = React.useState(false);
  const [picked, setPicked] = React.useState<string | null>(null);
  const now = cases[at];

  React.useEffect(() => {
    run.ask(isFound ? "ומה צריך להיות כתוב?" : "איזו מילה כאן לא נכונה?");
    run.progress(at / CASES);
  }, [run, at, isFound]);

  function touch(index: number, isWrongWord: boolean) {
    if (isFound || cleared.includes(index) || run.isOver) return;
    if (isWrongWord) {
      setFound(true);
      run.right(50);
      sounds.good(run.streak);
      return;
    }
    setCleared([...cleared, index]);
    sounds.bad();
    run.wrong();
  }

  function pick(option: string) {
    if (picked !== null || run.isOver) return;
    setPicked(option);
    if (option === now.answer) {
      run.right(70);
      sounds.good(run.streak);
      run.note({ question: `לא "${now.wrong}" אלא`, answer: now.answer, why: now.why });
    } else {
      sounds.bad();
      run.wrong({ question: `לא "${now.wrong}" אלא`, answer: now.answer, why: now.why });
    }
    window.setTimeout(
      () => {
        if (run.isOver) return;
        if (at + 1 >= CASES) {
          run.progress(1);
          run.over();
          return;
        }
        setAt(at + 1);
        setCleared([]);
        setFound(false);
        setPicked(null);
      },
      option === now.answer ? 1300 : 2300,
    );
  }

  return (
    <div className="game-body">
      <Sprite name="game/magnifier" className="detective-art" />
      <p key={at} className="detective-paper">
        {now.words.map((word, index) => {
          const isWrongWord = typeof word !== "string";
          const text = isWrongWord ? word.wrong : word;
          return (
            <button
              key={index}
              type="button"
              onClick={() => touch(index, isWrongWord)}
              className={cn(
                "detective-word",
                cleared.includes(index) && "is-cleared",
                isWrongWord && isFound && picked === null && "is-found",
                isWrongWord && picked !== null && "is-fixed",
              )}
            >
              {isWrongWord && picked !== null ? now.answer : text}
              {isWrongWord && now.tail}
            </button>
          );
        })}
      </p>
      {isFound && (
        <Choices options={now.options} answer={now.answer} picked={picked} onPick={pick} />
      )}
    </div>
  );
}
