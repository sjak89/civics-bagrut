import { ThumbsUp } from "lucide-react";

import { Morph } from "@/components/layout/page-motion";
import { ChapterGlyph } from "@/components/shared/chapter-icon";
import Link from "@/components/shared/link";
import { StatusBadge } from "@/components/shared/status-badge";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { chapterHue } from "@/lib/chapter-hue";
import { countLabel, formatPercent } from "@/lib/format";
import { chapterProgress, leftOfChapter } from "@/lib/progress";
import { cn } from "@/lib/utils";
import type { Chapter } from "@/types/domain";

/**
 * The poster of a chapter. Pressing it makes it grow into the top of the chapter's own page.
 * A `compact` one is a low card on a phone, for a list of all the chapters.
 */
export function ChapterCard({
  chapter,
  compact = false,
  className,
}: {
  chapter: Chapter;
  compact?: boolean;
  className?: string;
}) {
  const progress = chapterProgress(chapter);
  const { completed, total, percent, status } = progress;
  const left = leftOfChapter(progress);
  const taught = chapter.lessons.filter((lesson) => lesson.conceptCount > 0).length;
  return (
    <Morph name={`chapter-${chapter.id}`}>
      <Link
        href={routes.chapter(chapter.id)}
        prefetch
        style={chapterHue(chapter.id)}
        className={cn(
          "group relative isolate flex h-full min-h-72 flex-col overflow-hidden rounded-2xl p-5 text-white shadow-lift transition-[scale,filter] duration-400 ease-spring poster hover:brightness-110 active:scale-[0.96]",
          compact && "max-sm:min-h-0 max-sm:p-4",
          taught === 0 && "saturate-[0.55]",
          className,
        )}
      >
        <ChapterGlyph
          name={chapter.icon}
          className="absolute -end-7 -top-5 -z-10 size-48 -rotate-12 text-white/20 transition-transform duration-700 ease-spring group-hover:scale-110 group-hover:-rotate-6"
        />
        <div className={cn("flex items-start justify-between gap-3", compact && "max-sm:hidden")}>
          <StatusBadge status={status} onPoster />
        </div>
        <div className={cn("mt-auto pt-14", compact && "max-sm:pt-0")}>
          <p className="text-[0.8125rem] font-medium text-white/80">פרק {chapter.order}</p>
          <h3
            className={cn(
              "mt-0.5 text-2xl leading-tight font-bold tracking-tight",
              compact && "max-sm:text-[1.1875rem]",
            )}
          >
            {chapter.title}
          </h3>
          <p
            className={cn(
              "mt-1.5 line-clamp-2 text-sm leading-relaxed text-white/80",
              compact && "max-sm:hidden",
            )}
          >
            {chapter.description}
          </p>
          <div
            className={cn(
              "mt-4 mb-2 flex items-baseline justify-between gap-3 text-sm",
              compact && "max-sm:mt-2",
            )}
          >
            <span className="inline-flex items-center gap-1.5 font-medium text-white/90">
              {taught > 0 && <ThumbsUp className="size-4 shrink-0" aria-hidden />}
              <span>
                {completed === 0
                  ? countLabel(total, "שיעור אחד", "שיעורים")
                  : `${completed} מתוך ${total} שיעורים`}
                {taught > 0 ? " עם חומר" : ", עוד בלי חומר שלך"}
              </span>
            </span>
            <span className="font-semibold tabular-nums">{formatPercent(percent)}</span>
          </div>
          <Progress
            value={percent}
            label={`התקדמות בפרק ${chapter.title}`}
            className="bg-white/25"
            indicatorClassName="bg-white"
          />
          {left && (
            <p className={cn("mt-2 text-sm font-medium text-white/90", compact && "max-sm:hidden")}>
              {left}
            </p>
          )}
        </div>
      </Link>
    </Morph>
  );
}
