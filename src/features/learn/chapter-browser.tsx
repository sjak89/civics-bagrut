"use client";

import { useState } from "react";

import { ChapterCard } from "@/components/shared/chapter-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { chapterProgress } from "@/lib/progress";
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
  const visible = chapters.filter(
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
      <TabsContent value={filter} className="mt-5 outline-none">
        {visible.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">אין פרקים במצב הזה כרגע.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {visible.map((chapter) => (
              <li key={chapter.id}>
                <ChapterCard chapter={chapter} />
              </li>
            ))}
          </ul>
        )}
      </TabsContent>
    </Tabs>
  );
}
