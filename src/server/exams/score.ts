import type {
  WrittenExamAnswer,
  WrittenExamPart,
  WrittenExamQuestion,
  ReviewTopic,
} from "@/types/domain";

/** The arithmetic of a grade. The AI judges single answers, and everything else is computed. */

type Placed = Pick<WrittenExamQuestion, "id" | "number" | "part" | "group">;

export function isAnswered(answer: Pick<WrittenExamAnswer, "text" | "selected"> | undefined) {
  return answer !== undefined && (answer.selected !== null || answer.text.trim().length > 0);
}

/**
 * Which questions count. Where the student may choose, the first answers up to the required
 * number count and later ones do not. What is still missing in a group is filled with its
 * first unanswered questions, so that they are shown with no points.
 */
export function countedQuestions(
  parts: Pick<WrittenExamPart, "groups">[],
  questions: Placed[],
  answered: (id: string) => boolean,
) {
  return new Set(
    parts.flatMap((part, partIndex) =>
      part.groups.flatMap((group, groupIndex) => {
        const own = questions
          .filter((question) => question.part === partIndex && question.group === groupIndex)
          .sort((a, b) => a.number - b.number);
        return [
          ...own.filter((question) => answered(question.id)),
          ...own.filter((question) => !answered(question.id)),
        ]
          .slice(0, group.required)
          .map((question) => question.id);
      }),
    ),
  );
}

/** Points for a question, rounded to a quarter so that the parts of a grade are readable. */
export const toPoints = (percent: number, points: number) =>
  Math.round((Math.min(100, Math.max(0, percent)) / 100) * points * 4) / 4;

/** 0 to 100. */
export function finalGrade(
  parts: Pick<WrittenExamPart, "points">[],
  scores: { isCounted: boolean; score: number }[],
) {
  const total = parts.reduce((sum, part) => sum + part.points, 0);
  const earned = scores.reduce((sum, item) => sum + (item.isCounted ? item.score : 0), 0);
  return total === 0 ? 0 : Math.min(100, Math.round((earned / total) * 100));
}

const MAX_REVIEW = 6;
/** Losing less than this share of the points of a topic is no reason to study it again. */
const MIN_LOST_SHARE = 0.25;

/** The topics in which the most points were lost. Questions the student did not have to answer are left out. */
export function reviewTopics(
  questions: {
    topic: string;
    lesson: { id: string; chapterId: string; title: string } | null;
    points: number;
    score: number;
    isCounted: boolean;
  }[],
): ReviewTopic[] {
  const topics = new Map<string, ReviewTopic & { points: number }>();
  for (const question of questions.filter((item) => item.isCounted)) {
    const { lesson } = question;
    const key = lesson?.id ?? `topic ${question.topic}`;
    const topic = topics.get(key) ?? {
      title: lesson?.title ?? question.topic,
      lesson: lesson && { id: lesson.id, chapterId: lesson.chapterId },
      lostPoints: 0,
      points: 0,
    };
    topic.points += question.points;
    topic.lostPoints += question.points - question.score;
    topics.set(key, topic);
  }
  return [...topics.values()]
    .filter((topic) => topic.lostPoints / topic.points >= MIN_LOST_SHARE)
    .sort((a, b) => b.lostPoints - a.lostPoints)
    .slice(0, MAX_REVIEW)
    .map(({ title, lesson, lostPoints }) => ({ title, lesson, lostPoints }));
}
