import "server-only";

import { z } from "zod";

import { oralExamModes } from "@/features/oral-exam/modes";
import type { AskAi } from "@/server/ai/client";
import { IngestionError } from "@/server/ingestion/types";
import { generateQuestions } from "@/server/questions/generate";
import type { QuestionConcept, QuestionSource, QuestionSpec } from "@/server/questions/types";
import type { OralExamMode } from "@/types/domain";

import { stagesOf, type Candidate } from "./steps";

/** A prepared question with everything the grading needs, as stored in `examination_plans`. */
export const plannedQuestionSchema = z.object({
  number: z.number().int(),
  skill: z.enum(["definition", "concept", "example", "comparison", "scenario", "application"]),
  difficulty: z.number().int(),
  topic: z.string(),
  prompt: z.string(),
  passage: z.string().nullable(),
  criteria: z.array(
    z.object({
      text: z.string(),
      points: z.number(),
      kind: z.enum(["knowledge", "application"]).optional(),
    }),
  ),
  modelAnswer: z.string(),
  statements: z.array(
    z.object({ text: z.string(), quotes: z.array(z.string()), factIds: z.array(z.string()) }),
  ),
  lessonId: z.string(),
  chapterId: z.string(),
}) satisfies z.ZodType<Candidate>;
export type PlannedQuestion = z.infer<typeof plannedQuestionSchema>;

/** More in one request and the lighter models tend to break off. */
const PER_REQUEST = 10;
/** An examination with fewer questions than this share of its length is not worth starting. */
const MIN_SHARE = 0.6;

/** The levels that the questions of one kind take in turn. */
const LEVELS: Record<Candidate["skill"], QuestionSpec["difficulty"][]> = {
  definition: [1, 2],
  concept: [2, 1],
  example: [2, 1],
  comparison: [2, 3],
  scenario: [2, 3],
  application: [2, 3],
};

/** What to order: every kind of question, on different levels and about different concepts. */
export function orderQuestions(mode: OralExamMode, concepts: QuestionConcept[]): QuestionSpec[] {
  const seen: Partial<Record<Candidate["skill"], number>> = {};
  // Comparing and applying need a concept about which the material says more than one thing.
  const rich = concepts.filter((concept) => concept.statements.length > 1);
  return stagesOf(oralExamModes[mode].prepared).map((skill, index): QuestionSpec => {
    const place = seen[skill] ?? 0;
    seen[skill] = place + 1;
    const pool = skill !== "definition" && rich.length >= concepts.length / 2 ? rich : concepts;
    const isCase = skill === "scenario" || skill === "application";
    return {
      type: "open",
      skill,
      difficulty: LEVELS[skill][place % LEVELS[skill].length],
      conceptId: pool[index % pool.length].id,
      withPassage: isCase,
      spoken: true,
      brief: isCase
        ? "the passage is read aloud too, so it has 1 or 2 short sentences"
        : skill === "comparison"
          ? "compare it with a close concept from the statements, without a case"
          : "without a case",
    };
  });
}

/** Writes the questions of an examination from the student's material. */
export async function prepareQuestions(
  { mode, source, avoid }: { mode: OralExamMode; source: QuestionSource; avoid: string[] },
  ask: AskAi,
  signal?: AbortSignal,
): Promise<PlannedQuestion[]> {
  const specs = orderQuestions(mode, source.concepts);
  const groups = Array.from({ length: Math.ceil(specs.length / PER_REQUEST) }, (_, index) =>
    // Every request gets all kinds, so that a lost one does not leave out a whole part.
    specs.filter((_, place) => place % Math.ceil(specs.length / PER_REQUEST) === index),
  );
  const results = await Promise.allSettled(
    groups.map(async (group) =>
      (await generateQuestions({ source, specs: group, avoid }, ask, { signal })).map(
        (question) => ({ question, spec: group[question.spec] }),
      ),
    ),
  );
  const statements = source.concepts.flatMap((concept) => concept.statements);
  const prompts = new Set<string>();
  const questions = results
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .flatMap(({ question, spec }) => {
      if (question.type !== "open" || prompts.has(question.prompt)) return [];
      prompts.add(question.prompt);
      const facts = new Set(question.factIds);
      return {
        skill: spec.skill!,
        difficulty: question.difficulty,
        topic: question.topic,
        prompt: question.prompt,
        passage: question.passage,
        criteria: question.criteria,
        modelAnswer: question.modelAnswer,
        statements: statements.filter(({ factIds }) => factIds.some((id) => facts.has(id))),
        lessonId: question.lessonId,
        chapterId: question.chapterId,
      };
    })
    .map((question, index) => ({ number: index + 1, ...question }));

  if (questions.length < oralExamModes[mode].questions * MIN_SHARE) {
    const failure = results.find((result) => result.status === "rejected")?.reason;
    if (failure instanceof IngestionError) throw failure;
    throw new IngestionError("לא הצלחנו להכין מספיק שאלות. אפשר לנסות שוב.", "auto", {
      cause: failure,
    });
  }
  return questions;
}
