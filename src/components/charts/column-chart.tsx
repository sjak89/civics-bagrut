"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

export interface ColumnDatum {
  label: string;
  fullLabel: string;
  value: number;
}

/**
 * Single-series column chart. Built from HTML so it follows the page direction:
 * the first column sits on the right in Hebrew.
 */
export function ColumnChart({
  data,
  max,
  ticks,
  caption,
}: {
  data: ColumnDatum[];
  max: number;
  ticks: number[];
  caption: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const peak = data.reduce(
    (best, item, index) => (item.value > data[best].value ? index : best),
    0,
  );

  return (
    <figure aria-label={caption}>
      <div className="flex gap-3">
        <div className="relative h-52 w-6 shrink-0" aria-hidden>
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute start-0 translate-y-1/2 text-xs leading-none text-muted-foreground tabular-nums"
              style={{ bottom: `${(tick / max) * 100}%` }}
            >
              {tick}
            </span>
          ))}
        </div>
        <div className="relative h-52 flex-1">
          {ticks.map((tick) => (
            <div
              key={tick}
              aria-hidden
              className="absolute inset-x-0 h-px bg-border"
              style={{ bottom: `${(tick / max) * 100}%` }}
            />
          ))}
          <ul className="absolute inset-0 flex" onPointerLeave={() => setActive(null)}>
            {data.map((item, index) => {
              const showLabel = active === index || (active === null && index === peak);
              return (
                <li key={item.label} className="flex-1">
                  <button
                    type="button"
                    aria-label={`${item.fullLabel}: ${item.value}`}
                    onPointerEnter={() => setActive(index)}
                    onFocus={() => setActive(index)}
                    onBlur={() => setActive(null)}
                    className="group relative flex h-full w-full cursor-default items-end justify-center rounded-sm"
                  >
                    <span
                      className={cn(
                        "relative block w-full max-w-6 rounded-t-[4px] bg-primary transition-opacity duration-200",
                        active !== null && active !== index && "opacity-35",
                      )}
                      style={{ height: `${(item.value / max) * 100}%` }}
                    >
                      {showLabel && (
                        <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded bg-card px-1 text-[0.8125rem] font-semibold whitespace-nowrap">
                          {item.value}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="ms-9 mt-2 flex" aria-hidden>
        {data.map((item) => (
          <span key={item.label} className="flex-1 text-center text-xs text-muted-foreground">
            {item.label}
          </span>
        ))}
      </div>
    </figure>
  );
}
