import { ThumbsUp } from "lucide-react";
import Link from "next/link";

import { ChapterIcon } from "@/components/shared/chapter-icon";
import { StatusBadge } from "@/components/shared/status-badge";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { countLabel, formatPercent } from "@/lib/format";
import { chapterProgress } from "@/lib/progress";
import type { Chapter } from "@/types/domain";

export function ChapterCard({ chapter }: { chapter: Chapter }) {
  const { completed, total, percent, status } = chapterProgress(chapter);
  const taught = chapter.lessons.filter((lesson) => lesson.conceptCount > 0).length;
  return (
    <Link
      href={routes.chapter(chapter.id)}
      className="flex h-full flex-col rounded-xl bg-card p-5 shadow-card transition-[box-shadow,transform] duration-300 ease-out-soft hover:shadow-lift active:scale-[0.985]"
    >
      <div className="flex items-start justify-between gap-3">
        <ChapterIcon name={chapter.icon} />
        <StatusBadge status={status} />
      </div>
      <p className="mt-4 text-[0.8125rem] text-muted-foreground">פרק {chapter.order}</p>
      <h3 className="mt-0.5 text-lg leading-snug font-semibold">{chapter.title}</h3>
      <p className="mt-1 mb-4 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
        {chapter.description}
      </p>
      <div className="mt-auto">
        {taught === 0 && <p className="mb-3 text-sm text-muted-foreground">אין עדיין חומר שלך</p>}
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <span
            className={
              taught > 0
                ? "inline-flex items-center gap-1.5 font-medium text-success"
                : "text-muted-foreground"
            }
          >
            {taught > 0 && <ThumbsUp className="size-4" aria-hidden />}
            {completed === 0
              ? countLabel(total, "שיעור אחד", "שיעורים")
              : `${completed} מתוך ${total} שיעורים`}
            {taught > 0 && " עם חומר"}
          </span>
          <span className="font-semibold">{formatPercent(percent)}</span>
        </div>
        <Progress
          value={percent}
          label={`התקדמות בפרק ${chapter.title}`}
          indicatorClassName={status === "completed" ? "bg-success" : undefined}
        />
      </div>
    </Link>
  );
}
