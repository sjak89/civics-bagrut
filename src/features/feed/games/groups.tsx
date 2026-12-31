"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import type { GameProps } from "./list";
import { sounds } from "./sounds";

const TONES = [48, 155, 262, 330];

/** Sixteen words that hide four groups of four. */
export default function GroupsGame({ bank, run }: GameProps) {
  const [groups] = React.useState(() => bank.board);
  const [words, setWords] = React.useState(() => bank.mix(groups.flatMap((group) => group.words)));
  const [picked, setPicked] = React.useState<string[]>([]);
  const [found, setFound] = React.useState<number[]>([]);
  const [message, setMessage] = React.useState("");
  const [shakes, setShakes] = React.useState(0);
  const tried = React.useRef(new Set<string>());

  React.useEffect(() => {
    run.ask("מצאו ארבע מילים שקשורות זו לזו");
  }, [run]);

  const left = words.filter((word) => !found.some((index) => groups[index].words.includes(word)));

  function check() {
    if (picked.length !== 4 || run.isOver) return;
    const key = [...picked].sort().join();
    if (tried.current.has(key)) {
      setMessage("את זה כבר ניסיתם");
      return;
    }
    tried.current.add(key);
    const counts = groups.map(
      (group) => group.words.filter((word) => picked.includes(word)).length,
    );
    const at = counts.indexOf(4);
    if (at >= 0) {
      const all = [...found, at];
      setFound(all);
      setPicked([]);
      setMessage("");
      run.right(180);
      run.progress(all.length / 4);
      sounds.good(run.streak);
      run.note({ question: groups[at].name, answer: groups[at].words.join(", ") });
      if (all.length === 4) {
        sounds.win();
        run.over();
      }
      return;
    }
    setMessage(Math.max(...counts) === 3 ? "כמעט! שלוש מתוך ארבע" : "לא קבוצה, נסו שוב");
    setShakes((count) => count + 1);
    sounds.bad();
    // What was not found is told at the end.
    groups.forEach((group, index) => {
      if (!found.includes(index))
        run.note({ question: group.name, answer: group.words.join(", ") });
    });
    run.wrong();
  }

  return (
    <div className="game-body !pt-18">
      <div className="grid w-full max-w-lg gap-2">
        {found.map((index) => (
          <p
            key={index}
            className="groups-found"
            style={{ "--hue": TONES[index] } as React.CSSProperties}
          >
            <strong>{groups[index].name}</strong>
            {groups[index].words.join(", ")}
          </p>
        ))}
        <div key={shakes} className={cn("grid grid-cols-4 gap-2", shakes > 0 && "game-shaken")}>
          {left.map((word) => {
            const isOn = picked.includes(word);
            return (
              <button
                key={word}
                type="button"
                aria-pressed={isOn}
                className="groups-word"
                onClick={() => {
                  sounds.turn();
                  setMessage("");
                  if (isOn) setPicked(picked.filter((item) => item !== word));
                  else if (picked.length < 4) setPicked([...picked, word]);
                }}
              >
                {word}
              </button>
            );
          })}
        </div>
      </div>
      <p className="h-7 text-lg font-bold" role="status">
        {message}
      </p>
      <div className="flex w-full max-w-md gap-3">
        <button
          type="button"
          onClick={() => setWords(bank.mix(words))}
          className="h-13 flex-1 rounded-full bg-white/16 font-bold"
        >
          ערבוב
        </button>
        <button
          type="button"
          onClick={check}
          disabled={picked.length !== 4}
          className="feed-game-start h-13! flex-[1.6] justify-center transition-opacity disabled:opacity-45"
        >
          בדיקה
        </button>
      </div>
    </div>
  );
}
