"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

export interface LineDatum {
  /** Labels can repeat, for example with two exams on one day. */
  id: string;
  label: string;
  value: number;
  /** Shown below the chart for the chosen point. */
  detail?: string;
}

/**
 * Single-series line chart. Time runs left to right even on this right-to-left
 * page: mirrored, a rising grade would look like a falling one.
 */
export function LineChart({
  data,
  min,
  max,
  ticks,
  caption,
}: {
  data: LineDatum[];
  min: number;
  max: number;
  ticks: number[];
  caption: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const shown = active ?? data.length - 1;

  const x = (index: number) => ((index + 0.5) / data.length) * 100;
  const y = (value: number) => 100 - ((value - min) / (max - min)) * 100;
  const line = data.map((item, index) => `${x(index)},${y(item.value)}`).join(" ");
  const area = `${x(0)},100 ${line} ${x(data.length - 1)},100`;

  return (
    <figure aria-label={caption} dir="ltr">
      <div className="flex gap-3">
        <div className="relative h-52 w-6 shrink-0" aria-hidden>
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute start-0 -translate-y-1/2 text-xs leading-none text-muted-foreground tabular-nums"
              style={{ top: `${y(tick)}%` }}
            >
              {tick}
            </span>
          ))}
        </div>
        <div className="relative h-52 flex-1" onPointerLeave={() => setActive(null)}>
          {ticks.map((tick) => (
            <div
              key={tick}
              aria-hidden
              className="absolute inset-x-0 h-px bg-border"
              style={{ top: `${y(tick)}%` }}
            />
          ))}
          <div
            aria-hidden
            className={cn(
              "absolute inset-y-0 w-px bg-input transition-opacity",
              active === null && "opacity-0",
            )}
            style={{ left: `${x(shown)}%` }}
          />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full"
            aria-hidden
          >
            <polygon points={area} className="fill-primary/10" />
            <polyline
              points={line}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-primary"
            />
          </svg>
          <span
            aria-hidden
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary"
            style={{ left: `${x(shown)}%`, top: `${y(data[shown].value)}%` }}
          />
          <span
            aria-hidden
            className="absolute -translate-x-1/2 rounded bg-card px-1 text-[0.8125rem] font-semibold"
            style={{ left: `${x(shown)}%`, top: `calc(${y(data[shown].value)}% - 2rem)` }}
          >
            {data[shown].value}
          </span>
          <ul className="absolute inset-0 flex">
            {data.map((item, index) => (
              <li key={item.id} className="flex-1">
                <button
                  type="button"
                  aria-label={`${item.label}: ${item.value}${item.detail ? `, ${item.detail}` : ""}`}
                  onPointerEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                  className="h-full w-full cursor-default rounded-sm"
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="ms-9 mt-2 flex" aria-hidden>
        {data.map((item, index) => (
          <span
            key={item.id}
            className="flex-1 text-center text-xs whitespace-nowrap text-muted-foreground"
          >
            {index === 0 || index === data.length - 1 || index === active ? (
              <bdi>{item.label}</bdi>
            ) : (
              ""
            )}
          </span>
        ))}
      </div>
      {data[shown].detail && (
        <p dir="rtl" aria-hidden className="mt-3 text-center text-sm text-muted-foreground">
          <bdi>{data[shown].label}</bdi>: {data[shown].detail}
        </p>
      )}
    </figure>
  );
}
