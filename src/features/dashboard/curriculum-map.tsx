import { CircleCheck } from "lucide-react";
import Link from "next/link";

import { ChapterIcon } from "@/components/shared/chapter-icon";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { formatPercent } from "@/lib/format";
import { chapterProgress } from "@/lib/progress";
import { cn } from "@/lib/utils";
import type { Chapter } from "@/types/domain";

/** The whole curriculum at a glance; full detail lives in the learning centre. */
export function CurriculumMap({ chapters }: { chapters: Chapter[] }) {
  return (
    <ol className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
      {chapters.map((chapter) => {
        const { percent, status } = chapterProgress(chapter);
        return (
          <li key={chapter.id}>
            <Link
              href={routes.chapter(chapter.id)}
              className="flex h-full flex-col rounded-xl border bg-card p-4 shadow-card transition-[box-shadow,transform] duration-300 ease-out-soft hover:-translate-y-0.5 hover:shadow-lift"
            >
              <span className="flex items-start justify-between">
                <ChapterIcon
                  name={chapter.icon}
                  className={cn(
                    "size-10 [&>svg]:size-5",
                    status === "not-started" && "bg-secondary text-muted-foreground",
                  )}
                />
                <span className="text-sm text-muted-foreground tabular-nums">{chapter.order}</span>
              </span>
              <span className="mt-3 mb-4 text-[0.9375rem] leading-snug font-semibold">
                {chapter.title}
              </span>
              <span className="mt-auto flex items-center gap-2.5">
                <Progress
                  value={percent}
                  label={`התקדמות בפרק ${chapter.title}`}
                  className="h-1.5"
                  indicatorClassName={status === "completed" ? "bg-success" : undefined}
                />
                {status === "completed" ? (
                  <CircleCheck className="size-4 shrink-0 text-success" aria-label="הושלם" />
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatPercent(percent)}
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
