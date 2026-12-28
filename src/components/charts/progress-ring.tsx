import * as React from "react";

import { cn } from "@/lib/utils";

/** Starts at 12 o'clock and fills counter-clockwise, the reading direction in Hebrew. */
export function ProgressRing({
  value,
  label,
  size = 148,
  stroke = 12,
  trackClassName = "stroke-track",
  indicatorClassName = "stroke-primary",
  children,
}: {
  value: number;
  label: string;
  size?: number;
  stroke?: number;
  trackClassName?: string;
  indicatorClassName?: string;
  children?: React.ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      role="img"
      aria-label={`${label}: ${Math.round(clamped)}%`}
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0"
        style={{ transform: "scaleX(-1) rotate(-90deg)" }}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className={trackClassName}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          style={{ "--empty": circumference } as React.CSSProperties}
          className={cn(
            "ring-fill transition-[stroke-dashoffset] duration-700",
            indicatorClassName,
          )}
        />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}
