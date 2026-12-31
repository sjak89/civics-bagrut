"use client";

import { Plus } from "lucide-react";
import * as React from "react";

import type { GameProps } from "./list";
import { sounds } from "./sounds";

const ROUNDS = 9;

interface Placed {
  year: number;
  event: string;
  state: "start" | "right" | "wrong";
}

/** A line of time that grows. Every new event has one place on it. */
export default function OrderGame({ bank, run }: GameProps) {
  const [times] = React.useState(() => bank.times.slice(0, ROUNDS + 1));
  const [line, setLine] = React.useState<Placed[]>(() => [{ ...times[0], state: "start" }]);
  const [isBusy, setBusy] = React.useState(false);
  const last = React.useRef<HTMLLIElement>(null);
  const round = line.length;
  const now = round <= ROUNDS ? times[round] : undefined;

  React.useEffect(() => {
    run.ask(now ? `איפה על הציר: ${now.event}?` : "הציר שלם!");
    run.progress((round - 1) / ROUNDS);
  }, [run, now, round]);

  // The one that was just placed stays in sight.
  React.useEffect(() => {
    last.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [round]);

  function place(slot: number) {
    if (isBusy || !now || run.isOver) return;
    const fits =
      (slot === 0 || line[slot - 1].year <= now.year) &&
      (slot === line.length || line[slot].year >= now.year);
    const right = fits
      ? slot
      : line.findIndex((item) => item.year > now.year) < 0
        ? line.length
        : line.findIndex((item) => item.year > now.year);
    setLine([
      ...line.slice(0, right),
      { ...now, state: fits ? "right" : "wrong" },
      ...line.slice(right),
    ]);
    if (fits) {
      run.right(70 + round * 8);
      sounds.good(run.streak);
    } else {
      sounds.bad();
      run.wrong({ question: now.event, answer: String(now.year) }, true);
    }
    setBusy(true);
    window.setTimeout(() => setBusy(false), 450);
    if (round >= ROUNDS) window.setTimeout(() => run.over(), 700);
  }

  return (
    <div className="game-body !justify-start !pt-24">
      <ol className="order-line">
        {line.map((item, index) => (
          <React.Fragment key={item.event}>
            <Slot onPlace={() => place(index)} label={`לפני ${item.event}`} isOn={!!now} />
            <li
              ref={
                item === line.find(({ event }) => event === times[round - 1]?.event) ? last : null
              }
              className="order-item"
              data-state={item.state}
            >
              <span>{item.year}</span>
              {item.event}
            </li>
          </React.Fragment>
        ))}
        <Slot onPlace={() => place(line.length)} label="אחרי כולם" isOn={!!now} />
      </ol>
    </div>
  );
}

function Slot({ onPlace, label, isOn }: { onPlace: () => void; label: string; isOn: boolean }) {
  return (
    <li className="contents">
      <button
        type="button"
        onClick={onPlace}
        disabled={!isOn}
        aria-label={`להניח ${label}`}
        className="order-slot"
      >
        <span>
          <Plus aria-hidden />
        </span>
      </button>
    </li>
  );
}
