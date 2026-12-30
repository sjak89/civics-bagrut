"use client";

import { useState } from "react";

import { ChapterCard } from "@/components/shared/chapter-card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { countLabel } from "@/lib/format";
import { chapterProgress, splitByMaterial } from "@/lib/progress";
import type { Chapter, CompletionStatus } from "@/types/domain";

type Filter = "all" | CompletionStatus;

const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "הכול" },
  { value: "in-progress", label: "בתהליך" },
  { value: "completed", label: "הושלמו" },
  { value: "not-started", label: "טרם התחילו" },
];

export function ChapterBrowser({ chapters }: { chapters: Chapter[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [showsAll, setShowsAll] = useState(false);
  const open = chapters
    .map((chapter) => splitByMaterial(chapter).open)
    .filter((chapter) => chapter.lessons.length > 0);
  const hidden =
    chapters.reduce((sum, chapter) => sum + chapter.lessons.length, 0) -
    open.reduce((sum, chapter) => sum + chapter.lessons.length, 0);
  // Before the first file there is nothing to choose from, so the whole list is shown.
  const hasMaterial = open.some((chapter) =>
    chapter.lessons.some((lesson) => lesson.conceptCount > 0),
  );
  const canSwitch = hasMaterial && hidden > 0;
  const visible = (canSwitch && !showsAll ? open : chapters).filter(
    (chapter) => filter === "all" || chapterProgress(chapter).status === filter,
  );

  return (
    <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
      <TabsList aria-label="סינון פרקים" className="w-full sm:w-fit">
        {filters.map((item) => (
          <TabsTrigger key={item.value} value={item.value} className="px-3 sm:px-5">
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={filter} className="mt-4 outline-none lg:mt-5">
        {visible.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">אין פרקים במצב הזה כרגע.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-5">
            {visible.map((chapter) => (
              <li key={chapter.id} className="scroll-in">
                <ChapterCard chapter={chapter} compact />
              </li>
            ))}
          </ul>
        )}
        {canSwitch && (
          <Button
            variant="ghost"
            className="mx-auto mt-5 flex h-auto min-h-11 whitespace-normal text-muted-foreground"
            aria-pressed={showsAll}
            onClick={() => setShowsAll(!showsAll)}
          >
            {showsAll
              ? "להציג רק שיעורים עם חומר"
              : `להציג גם ${countLabel(hidden, "נושא אחד", "נושאים")} בלי חומר`}
          </Button>
        )}
      </TabsContent>
    </Tabs>
  );
}
