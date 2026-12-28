"use client";

import { Star } from "lucide-react";
import { useLayoutEffect } from "react";

import Link from "@/components/shared/link";
import { routes } from "@/config/navigation";
import { countedPoints, useShownPoints } from "@/lib/shown-points";

export function PointsLink({ points }: { points: number }) {
  useLayoutEffect(() => countedPoints(points), [points]);
  const shown = useShownPoints(points);
  return (
    <Link
      href={routes.learn}
      aria-label={`${shown} נקודות. לשיעורים`}
      className="flex h-11 items-center gap-1.5 rounded-full px-2.5 text-[0.9375rem] font-semibold tabular-nums transition-colors hover:bg-accent"
    >
      {/* A new number is a new star, so it jumps when points were earned. */}
      <Star key={shown} className="size-[1.125rem] pop fill-current text-star" aria-hidden />
      {shown}
    </Link>
  );
}
