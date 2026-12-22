import type { Chapter, CompletionStatus } from "@/types/domain";

export function chapterProgress(chapter: Chapter) {
  const completed = chapter.lessons.filter((lesson) => lesson.completed).length;
  const total = chapter.lessons.length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const status: CompletionStatus =
    completed === 0 ? "not-started" : completed === total ? "completed" : "in-progress";
  return { completed, total, percent, status };
}

/**
 * The first unfinished lesson of a chapter, preferring one that the student has material for.
 * When all are done, the first lesson.
 */
export function nextLessonOf(chapter: Chapter) {
  const open = chapter.lessons.filter((lesson) => !lesson.completed);
  return open.find((lesson) => lesson.state !== "no-material") ?? open[0] ?? chapter.lessons[0];
}
