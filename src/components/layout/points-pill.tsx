import { Star } from "lucide-react";
import Link from "next/link";

import { routes } from "@/config/navigation";
import { services } from "@/services";

/** All the points of the student, on every page. */
export async function PointsPill() {
  const { points } = await services.learning.getSummary();
  return (
    <Link
      href={routes.learn}
      aria-label={`${points} נקודות. לשיעורים`}
      className="flex h-11 items-center gap-1.5 rounded-full px-2.5 text-[0.9375rem] font-semibold tabular-nums transition-colors hover:bg-accent"
    >
      <Star className="size-[1.125rem] fill-current text-star" aria-hidden />
      {points}
    </Link>
  );
}
