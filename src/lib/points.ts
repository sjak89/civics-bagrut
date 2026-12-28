import type { Chapter, Lesson } from "@/types/domain";

/** For finishing a lesson: its film was watched up to the summary, or its check was answered. */
export const FINISH_POINTS = 50;
/** For a check with only right answers. A lower score gives its share. */
export const CHECK_POINTS = 50;

export const checkPoints = (score: number | null) =>
  Math.round(((score ?? 0) * CHECK_POINTS) / 100);

/**
 * The points of one lesson. They follow from what is saved about the lesson anyway, so they
 * need no record of their own, and a lesson can never be counted twice.
 */
export const lessonPoints = ({ completed, checkScore }: Pick<Lesson, "completed" | "checkScore">) =>
  (completed ? FINISH_POINTS : 0) + checkPoints(checkScore);

export const totalPoints = (chapters: Chapter[]) =>
  chapters.reduce(
    (sum, chapter) => sum + chapter.lessons.reduce((all, lesson) => all + lessonPoints(lesson), 0),
    0,
  );
