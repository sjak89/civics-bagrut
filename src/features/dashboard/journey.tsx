import { ChapterCard } from "@/components/shared/chapter-card";
import type { Chapter } from "@/types/domain";

/** All the chapters in a row that is swiped. The one in the middle faces the student. */
export function Journey({ chapters }: { chapters: Chapter[] }) {
  return (
    <ol
      aria-label="פרקי הבגרות"
      className="-mx-4 scrollbar-none flex snap-x snap-mandatory gap-3 overflow-x-auto px-[max(1rem,calc(50%-9rem))] py-2 sm:-mx-6 sm:snap-proximity sm:gap-4 sm:px-6 sm:py-5 lg:-mx-8 lg:px-8"
    >
      {chapters.map((chapter) => (
        <li key={chapter.id} className="w-72 shrink-0 swing snap-center">
          <ChapterCard chapter={chapter} className="min-h-72 sm:min-h-96" />
        </li>
      ))}
    </ol>
  );
}
