"use client";

import { Delete } from "lucide-react";
import * as React from "react";

import type { GameProps } from "./list";
import { sounds } from "./sounds";

const TRIES = 6;
const WORDS = 3;
const ROWS = ["קראטופ", "שדגכעיחל", "זסבהנמצת"];
const ENDS: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
const plain = (word: string) => [...word].map((letter) => ENDS[letter] ?? letter).join("");
/** The last letter of a word is written in its own way. */
const FINAL: Record<string, string> = { כ: "ך", מ: "ם", נ: "ן", פ: "ף", צ: "ץ" };

type Mark = "hit" | "near" | "miss";

/** Green for a letter in its place, yellow for one that is elsewhere. Every letter counts once. */
export function marksOf(guess: string, word: string): Mark[] {
  const left = [...word];
  const marks: Mark[] = [...guess].map((letter, i) => {
    if (letter !== word[i]) return "miss";
    left[i] = "";
    return "hit";
  });
  return marks.map((mark, i) => {
    if (mark === "hit") return mark;
    const at = left.indexOf(guess[i]);
    if (at < 0) return "miss";
    left[at] = "";
    return "near";
  });
}

export default function LettersGame({ bank, run }: GameProps) {
  const [words] = React.useState(() => bank.words.slice(0, WORDS));
  const [at, setAt] = React.useState(0);
  const [guesses, setGuesses] = React.useState<string[]>([]);
  const [typed, setTyped] = React.useState("");
  const [isDone, setDone] = React.useState(false);
  const [shakes, setShakes] = React.useState(0);
  const { word, clue } = words[at];
  const goal = plain(word);

  React.useEffect(() => {
    run.ask(clue);
    run.progress(at / WORDS);
  }, [run, at, clue]);

  const press = React.useCallback(
    (key: string) => {
      if (isDone || run.isOver) return;
      if (key === "back") {
        setTyped((now) => now.slice(0, -1));
        return;
      }
      if (key !== "enter") {
        sounds.turn();
        setTyped((now) => (now.length < goal.length ? now + key : now));
        return;
      }
      if (typed.length < goal.length) {
        setShakes((count) => count + 1);
        sounds.bad();
        return;
      }
      const now = [...guesses, typed];
      setGuesses(now);
      setTyped("");
      const isRight = typed === goal;
      if (!isRight && now.length < TRIES) {
        sounds.swish();
        return;
      }
      setDone(true);
      const wait = goal.length * 160 + 250;
      window.setTimeout(() => {
        if (isRight) {
          run.right(100 + (TRIES - now.length) * 40);
          sounds.win();
          run.note({ question: clue, answer: word });
        } else {
          run.wrong({ question: clue, answer: word });
          sounds.bad();
        }
      }, wait);
      window.setTimeout(
        () => {
          if (at + 1 >= WORDS) {
            run.progress(1);
            run.over();
            return;
          }
          setAt(at + 1);
          setGuesses([]);
          setDone(false);
        },
        wait + (isRight ? 1300 : 2600),
      );
    },
    [at, clue, goal, guesses, isDone, run, typed, word],
  );

  React.useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "Enter") press("enter");
      else if (event.key === "Backspace") press("back");
      else if (/^[א-ת]$/.test(event.key)) press(plain(event.key));
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [press]);

  const known = new Map<string, Mark>();
  for (const guess of guesses)
    marksOf(guess, goal).forEach((mark, i) => {
      const before = known.get(guess[i]);
      if (before !== "hit" && !(before === "near" && mark === "miss")) known.set(guess[i], mark);
    });

  return (
    <div className="game-body !justify-between !pt-20">
      <div
        className="letters-board"
        style={{ "--letters": goal.length } as React.CSSProperties}
        role="status"
        aria-label={guesses.at(-1) ?? "עוד לא ניחשתם"}
      >
        {Array.from({ length: TRIES }, (_, row) => {
          const guess = guesses[row];
          const isNow = row === guesses.length && !isDone;
          const letters = guess ?? (isNow ? typed : "");
          const marks = guess ? marksOf(guess, goal) : [];
          return (
            <div
              key={isNow ? `now-${shakes}` : row}
              className="letters-row"
              data-shaken={isNow && shakes > 0}
            >
              {Array.from({ length: goal.length }, (_, i) => {
                const letter = letters[i] ?? "";
                return (
                  <span
                    key={i}
                    className="letters-cell"
                    data-mark={marks[i]}
                    data-typed={!guess && letter !== ""}
                    style={{ "--i": i } as React.CSSProperties}
                  >
                    {i === goal.length - 1 ? (FINAL[letter] ?? letter) : letter}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="letters-keys">
        {ROWS.map((row, index) => (
          <div key={row}>
            {index === 2 && (
              <button type="button" className="letters-key is-wide" onClick={() => press("enter")}>
                בדיקה
              </button>
            )}
            {[...row].map((letter) => (
              <button
                key={letter}
                type="button"
                className="letters-key"
                data-mark={known.get(letter)}
                onClick={() => press(letter)}
              >
                {letter}
              </button>
            ))}
            {index === 0 && (
              <button
                type="button"
                className="letters-key is-wide"
                aria-label="מחיקה"
                onClick={() => press("back")}
              >
                <Delete className="size-5" aria-hidden />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
