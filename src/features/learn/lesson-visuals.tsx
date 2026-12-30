"use client";

import type { LessonDistinction, LessonVisual } from "@/types/domain";

/** A process as numbered steps, or an idea as the parts it is made of. */
export function VisualFigure({ visual }: { visual: LessonVisual }) {
  return (
    <figure className="rounded-lg bg-secondary/70 p-4 sm:p-6">
      <figcaption className="font-semibold">{visual.text}</figcaption>
      {visual.kind === "steps" ? (
        <ol className="mt-4">
          {visual.items.map((item, index) => (
            <li key={index} className="relative flex gap-4 pb-5 last:pb-0">
              {index < visual.items.length - 1 && (
                <span
                  aria-hidden
                  className="absolute start-[1.0625rem] top-9 bottom-0 w-0.5 bg-primary/25"
                />
              )}
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
              >
                {index + 1}
              </span>
              <span className="min-w-0 pt-1.5">
                <span className="block leading-snug font-semibold">{item.label}</span>
                <span className="mt-0.5 block text-[0.9375rem] leading-relaxed text-muted-foreground">
                  {item.detail}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visual.items.map((item, index) => (
            <li key={index} className="rounded-md bg-card p-4 shadow-card">
              <span className="block leading-snug font-semibold text-primary">{item.label}</span>
              <span className="mt-1 block text-[0.9375rem] leading-relaxed">{item.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

/** Two concepts side by side. Two columns stay readable on a phone, three do not. */
export function DistinctionTable({ item }: { item: LessonDistinction }) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full table-fixed text-start text-[0.9375rem] leading-relaxed">
        <caption className="sr-only">
          ההבדל בין {item.first} לבין {item.second}
        </caption>
        <thead className="bg-primary-soft">
          <tr>
            <th scope="col" className="px-3 py-3 text-start font-semibold sm:px-4">
              {item.first}
            </th>
            <th scope="col" className="border-s px-3 py-3 text-start font-semibold sm:px-4">
              {item.second}
            </th>
          </tr>
        </thead>
        {item.rows.map((row, index) => (
          <tbody key={index} className="border-t">
            <tr>
              <th
                scope="rowgroup"
                colSpan={2}
                className="px-3 pt-3 text-start text-sm font-medium text-muted-foreground sm:px-4"
              >
                {row.aspect}
              </th>
            </tr>
            <tr className="align-top">
              <td className="px-3 pt-1 pb-3 sm:px-4">{row.first}</td>
              <td className="border-s px-3 pt-1 pb-3 sm:px-4">{row.second}</td>
            </tr>
          </tbody>
        ))}
      </table>
    </div>
  );
}
