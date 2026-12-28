import type { Chapter, CompletionStatus } from "@/types/domain";

export function chapterProgress(chapter: Chapter) {
  const completed = chapter.lessons.filter((lesson) => lesson.completed).length;
  const total = chapter.lessons.length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const status: CompletionStatus =
    completed === 0 ? "not-started" : completed === total ? "completed" : "in-progress";
  return { completed, total, percent, status };
}

/** What is left of a chapter that was started, such as "נשארו 50%". Null before the first lesson. */
export function leftOfChapter({ completed, percent, status }: ReturnType<typeof chapterProgress>) {
  if (completed === 0) return null;
  return status === "completed" ? "סיימת את כל הפרק" : `נשארו עוד ${100 - percent}%`;
}

/**
 * The first unfinished lesson of a chapter, preferring one that the student has material for.
 * When all are done, the first lesson.
 */
export function nextLessonOf(chapter: Chapter) {
  const open = chapter.lessons.filter((lesson) => !lesson.completed);
  return open.find((lesson) => lesson.state !== "no-material") ?? open[0] ?? chapter.lessons[0];
}

/**
 * Splits a chapter into what the student can study now and the topics that still wait for
 * material. A lesson they finished stays, also when its file was deleted.
 */
export function splitByMaterial(chapter: Chapter) {
  const isOpen = (lesson: Chapter["lessons"][number]) =>
    lesson.conceptCount > 0 || lesson.completed;
  return {
    open: { ...chapter, lessons: chapter.lessons.filter(isOpen) },
    waiting: chapter.lessons.filter((lesson) => !isOpen(lesson)),
  };
}
