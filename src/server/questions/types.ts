import type { LessonStatement } from "@/server/lessons/write";
import type { CriterionResult, RubricCriterion, RubricDimension } from "@/types/domain";

export type QuestionType = "multiple-choice" | "open" | "fill-blank" | "matching";

/** What a question asks the student to do. */
export type QuestionSkill =
  "definition" | "concept" | "example" | "comparison" | "scenario" | "application";

/** 1: recall. 2: understanding. 3: applying to a new case, as in the longer exam questions. */
export type Difficulty = 1 | 2 | 3;

/** One concept of the student's knowledge base, and the lesson it is taught in. */
export interface QuestionConcept {
  id: string;
  name: string;
  chapterId: string;
  lessonId: string;
  lessonTitle: string;
  statements: LessonStatement[];
}

export interface QuestionSource {
  concepts: QuestionConcept[];
}

export interface QuestionSpec {
  type: QuestionType;
  difficulty: Difficulty;
  skill?: QuestionSkill;
  /** The concept it should be about. Not used for matching, which needs several. */
  conceptId?: string;
  /** An invented event or text that the question refers to, as in the exam. */
  withPassage?: boolean;
  /** What the criteria of an open question add up to. 100 when missing. */
  points?: number;
  /** Short enough to be read aloud. */
  spoken?: boolean;
  /** Instructions for this question only, in English. Written by our code, never by a student. */
  brief?: string;
  /** Fixed parts of the rubric, in order. The AI words each one, and code sets the points. */
  criteria?: { role: string; points: number; kind?: RubricCriterion["kind"] }[];
  /** Questions with the same key share one longer passage. */
  passageKey?: string;
}

interface QuestionBase {
  /** Which spec it answers, by its place in the list. */
  spec: number;
  difficulty: Difficulty;
  prompt: string;
  /** The name of the concept, or of the lesson when it covers several concepts. */
  topic: string;
  chapterId: string;
  lessonId: string;
  conceptId: string;
  /** The facts in the student's documents that the question rests on. Never empty. */
  factIds: string[];
}

export interface GeneratedMultipleChoice extends QuestionBase {
  type: "multiple-choice";
  passage: string | null;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GeneratedOpen extends QuestionBase {
  type: "open";
  passage: string | null;
  criteria: RubricCriterion[];
  modelAnswer: string;
}

export interface GeneratedFillBlank extends QuestionBase {
  type: "fill-blank";
  /** `prompt` has BLANK exactly once. The first answer is the one that is shown. */
  answers: string[];
  explanation: string;
}

export interface GeneratedMatching extends QuestionBase {
  type: "matching";
  pairs: { term: string; definition: string }[];
}

export type GeneratedQuestion =
  GeneratedMultipleChoice | GeneratedOpen | GeneratedFillBlank | GeneratedMatching;

/** What stands for the missing words of a fill-in-the-blank question. */
export const BLANK = "____";

/* ---------- Grading ---------- */

export interface AnswerToGrade {
  id: string;
  prompt: string;
  passage?: string | null;
  criteria: RubricCriterion[];
  modelAnswer: string;
  /** What the student's documents say about it. They are the authority on what is correct. */
  statements: LessonStatement[];
  answer: string;
  /** The answer is a transcript of speech. */
  spoken?: boolean;
  /** Clarifying questions on the same question. The criteria are judged on the whole exchange. */
  followUps?: { prompt: string; answer: string }[];
}

export interface AnswerGrade {
  /** 0 to 100. */
  score: number;
  /** 0 to 100, or null when the question does not test it. */
  dimensions: Record<RubricDimension, number | null>;
  /** The dimensions that were asked for in `extraDimensions`. They never change the score. */
  extra: Record<string, number | null>;
  /** In the order of the question's criteria. */
  criteria: CriterionResult[];
  mistakes: { quote: string; correction: string }[];
  /** Parts of the answer that do not answer the question. They earn nothing. */
  irrelevant: string[];
  improvements: string[];
  feedback: string;
}
