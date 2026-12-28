import { z } from "zod";

import { oralExamModes } from "@/features/oral-exam/modes";
import type { OralExamMode } from "@/types/domain";

import { SKILLS, stagesOf, type Candidate } from "./steps";

const criteriaSchema = z.array(
  z.object({
    text: z.string(),
    points: z.number(),
    kind: z.enum(["knowledge", "application"]).optional(),
  }),
);

/** A chosen question with everything the grading needs, as stored in `examination_plans`. */
export const plannedQuestionSchema = z.object({
  number: z.number().int(),
  skill: z.enum(SKILLS),
  difficulty: z.number().int(),
  topic: z.string(),
  prompt: z.string(),
  passage: z.string().nullable(),
  criteria: criteriaSchema,
  modelAnswer: z.string(),
  statements: z.array(
    z.object({ text: z.string(), quotes: z.array(z.string()), factIds: z.array(z.string()) }),
  ),
  lessonId: z.string(),
  chapterId: z.string(),
  // Empty in examinations from before the questions came from real ones.
  source: z.string().default(""),
  explanation: z.string().default(""),
}) satisfies z.ZodType<Candidate>;
export type PlannedQuestion = z.infer<typeof plannedQuestionSchema>;

/** A question of a past Bagrut examination, with the answer key of the Ministry of Education. */
export type BagrutQuestion = Omit<PlannedQuestion, "number" | "statements">;

export const BAGRUT_COLUMNS =
  "source, topic, chapter_id, lesson_id, skill, difficulty, passage, prompt, criteria, model_answer, explanation";

export function toBagrutQuestion(row: {
  source: string;
  topic: string;
  chapter_id: string;
  lesson_id: string;
  skill: string;
  difficulty: number;
  passage: string | null;
  prompt: string;
  criteria: unknown;
  model_answer: string;
  explanation: string;
}): BagrutQuestion {
  return {
    source: row.source,
    topic: row.topic,
    chapterId: row.chapter_id,
    lessonId: row.lesson_id,
    skill: z.enum(SKILLS).parse(row.skill),
    difficulty: row.difficulty,
    passage: row.passage,
    prompt: row.prompt,
    criteria: criteriaSchema.parse(row.criteria),
    modelAnswer: row.model_answer,
    explanation: row.explanation,
  };
}

/** Every school teaches only one of these clusters, so nobody is asked about one by surprise. */
const ELECTIVE = "elective";

/**
 * Chooses the questions of an examination: every kind, from different topics. Questions that the
 * student was asked lately come last, and those from lessons that they have material on come first.
 */
export function chooseQuestions({
  mode,
  bank,
  recent,
  lessonIds,
  random = Math.random,
}: {
  mode: OralExamMode;
  bank: BagrutQuestion[];
  /** Prompts of earlier examinations, as they were asked. */
  recent: string[];
  lessonIds: Set<string>;
  random?: () => number;
}): PlannedQuestion[] {
  const isRecent = (question: BagrutQuestion) =>
    recent.some((prompt) => prompt.endsWith(question.prompt));
  const open = bank.map((question) => ({
    question,
    isRecent: isRecent(question) ? 1 : 0,
    isForeign:
      lessonIds.has(question.lessonId) || (lessonIds.size === 0 && question.chapterId !== ELECTIVE)
        ? 0
        : 1,
    luck: random(),
  }));
  const topics = new Map<string, number>();
  const chosen: PlannedQuestion[] = [];
  for (const skill of stagesOf(oralExamModes[mode].prepared)) {
    const [next] = open
      .map((entry) => ({
        entry,
        order: [
          entry.isRecent,
          Math.abs(SKILLS.indexOf(entry.question.skill) - SKILLS.indexOf(skill)),
          entry.isForeign,
          topics.get(entry.question.topic) ?? 0,
          entry.luck,
        ],
      }))
      .sort((a, b) => {
        const index = a.order.findIndex((value, i) => value !== b.order[i]);
        return index < 0 ? 0 : a.order[index] - b.order[index];
      });
    if (!next) break;
    const { question } = next.entry;
    open.splice(open.indexOf(next.entry), 1);
    topics.set(question.topic, (topics.get(question.topic) ?? 0) + 1);
    chosen.push({ ...question, number: chosen.length + 1, statements: [] });
  }
  return chosen;
}
