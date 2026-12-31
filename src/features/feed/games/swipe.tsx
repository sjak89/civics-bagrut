"use client";

import { Check, X } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

import type { GameProps } from "./list";
import { sounds } from "./sounds";

const FAR = 90;
const FLY_MS = 260;

/** Right is true and left is not, one sentence after the other, against the clock. */
export default function SwipeGame({ bank, run }: GameProps) {
  const [facts] = React.useState(() => bank.facts);
  const [at, setAt] = React.useState(0);
  const [x, setX] = React.useState(0);
  const [isHeld, setHeld] = React.useState(false);
  const [flies, setFlies] = React.useState<{ side: 1 | -1; isRight: boolean } | null>(null);
  const from = React.useRef(0);
  const fact = facts[at % facts.length];
  const next = facts[(at + 1) % facts.length];

  React.useEffect(() => {
    run.ask("ימינה: נכון. שמאלה: לא נכון.");
  }, [run]);

  const answer = React.useCallback(
    (side: 1 | -1) => {
      if (flies || run.isOver) return;
      const isRight = (side === 1) === fact.isTrue;
      setFlies({ side, isRight });
      setHeld(false);
      sounds.swish();
      if (isRight) {
        run.right(60);
        sounds.good(run.streak);
      } else {
        sounds.bad();
        run.wrong({
          question: fact.text,
          answer: fact.isTrue ? "זה נכון" : "זה לא נכון",
          why: fact.why,
        });
      }
      window.setTimeout(() => {
        setFlies(null);
        setX(0);
        setAt((count) => count + 1);
      }, FLY_MS);
    },
    [fact, flies, run],
  );

  React.useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") answer(1);
      if (event.key === "ArrowLeft") answer(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [answer]);

  const shift = flies ? flies.side * 620 : x;
  const lean = Math.max(-1, Math.min(1, (flies ? flies.side * FAR : x) / FAR));
  return (
    <div className="game-body touch-none" style={{ "--hue": 262 } as React.CSSProperties}>
      <div className="relative h-[min(46dvh,24rem)] w-full max-w-sm">
        <p className="swipe-card scale-94 opacity-80" aria-hidden>
          {next.text}
        </p>
        <div
          key={at}
          role="group"
          aria-label="נכון או לא נכון"
          className="swipe-card cursor-grab active:cursor-grabbing"
          style={{
            transform: `translateX(${shift}px) rotate(${lean * 9}deg)`,
            transition: isHeld ? "none" : `transform ${FLY_MS}ms var(--ease-out-soft)`,
          }}
          onPointerDown={(event) => {
            if (flies) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            from.current = event.clientX;
            setHeld(true);
          }}
          onPointerMove={(event) => isHeld && setX(event.clientX - from.current)}
          onPointerUp={() => {
            if (!isHeld) return;
            setHeld(false);
            if (Math.abs(x) > FAR) answer(x > 0 ? 1 : -1);
            else setX(0);
          }}
          onPointerCancel={() => {
            setHeld(false);
            setX(0);
          }}
        >
          <span
            className="swipe-tint bg-[#1fc77e]"
            style={{ opacity: Math.max(0, lean) * 0.9 }}
            aria-hidden
          />
          <span
            className="swipe-tint bg-[#ef3e58]"
            style={{ opacity: Math.max(0, -lean) * 0.9 }}
            aria-hidden
          />
          <span
            className={cn("swipe-stamp end-auto right-5 -rotate-12", lean < 0.25 && "opacity-0")}
            aria-hidden
          >
            נכון
          </span>
          <span
            className={cn("swipe-stamp left-5 rotate-12", lean > -0.25 && "opacity-0")}
            aria-hidden
          >
            לא נכון
          </span>
          <span
            className={cn("relative transition-colors", Math.abs(lean) > 0.35 && "text-white")}
            aria-live="polite"
          >
            {fact.text}
          </span>
        </div>
      </div>
      <div className="mt-2 flex w-full max-w-sm justify-between gap-4">
        <button
          type="button"
          onClick={() => answer(1)}
          className="swipe-button bg-[#1fc77e] [--deep:#0b7a4a]"
        >
          <Check aria-hidden /> נכון
        </button>
        <button
          type="button"
          onClick={() => answer(-1)}
          className="swipe-button bg-[#ef3e58] [--deep:#9c1730]"
        >
          <X aria-hidden /> לא נכון
        </button>
      </div>
    </div>
  );
}
