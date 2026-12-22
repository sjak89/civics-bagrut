import type { Chapter, CompletionStatus } from "@/types/domain";

export function chapterProgress(chapter: Chapter) {
  const completed = chapter.lessons.filter((lesson) => lesson.completed).length;
  const total = chapter.lessons.length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const status: CompletionStatus =
    completed === 0 ? "not-started" : completed === total ? "completed" : "in-progress";
  return { completed, total, percent, status };
}

/** The first unfinished lesson of a chapter, or the first lesson when all are done. */
export function nextLessonOf(chapter: Chapter) {
  return chapter.lessons.find((lesson) => !lesson.completed) ?? chapter.lessons[0];
}
