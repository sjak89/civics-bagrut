import "server-only";

import type { Json, TablesInsert } from "@/lib/supabase/database.types";
import type { GeneratedQuestion } from "@/server/questions/types";
import type {
  CardRating,
  Difficulty,
  OpenGrade,
  PracticeAnswer,
  PracticeQuestion,
  PracticeSolution,
  RubricCriterion,
} from "@/types/domain";

import { correctMatches, definitionOrder, gradeBlank, type Pair } from "./closed";

export const QUESTION_COLUMNS =
  "id, question_type, difficulty, topic, prompt, passage, options, correct_index, explanation, rubric, model_answer, answers, pairs, fact_ids";
export const CARD_COLUMNS = "id, topic, front, back, fact_ids";
export const ANSWER_COLUMNS =
  "id, position, status, score, is_correct, selected_index, answer_text, matches, rating, feedback, created_at";

export interface QuestionRow {
  id: string;
  question_type: string;
  difficulty: number;
  topic: string;
  prompt: string;
  passage: string | null;
  options: string[] | null;
  correct_index: number | null;
  explanation: string | null;
  rubric: Json | null;
  model_answer: string | null;
  answers: string[] | null;
  pairs: Json | null;
  fact_ids: string[];
}

export interface CardRow {
  id: string;
  topic: string;
  front: string;
  back: string;
  fact_ids: string[];
}

export interface AnswerRow {
  id: string;
  position: number;
  status: string;
  score: number | null;
  is_correct: boolean | null;
  selected_index: number | null;
  answer_text: string | null;
  matches: number[] | null;
  rating: string | null;
  feedback: Json | null;
  created_at: string;
}

export const rubricOf = (row: QuestionRow) => row.rubric as unknown as RubricCriterion[];
export const pairsOf = (row: QuestionRow) => row.pairs as unknown as Pair[];

/** The question without its answer. The table's constraint guarantees the columns of each type. */
export function toQuestion(row: QuestionRow): PracticeQuestion {
  const base = {
    topic: row.topic,
    difficulty: row.difficulty as Difficulty,
    prompt: row.prompt,
    passage: row.passage,
  };
  switch (row.question_type) {
    case "multiple-choice":
      return { ...base, type: "multiple-choice", options: row.options! };
    case "fill-blank":
      return { ...base, type: "fill-blank" };
    case "matching": {
      const pairs = pairsOf(row);
      return {
        ...base,
        type: "matching",
        terms: pairs.map((pair) => pair.term),
        definitions: definitionOrder(pairs).map((index) => pairs[index].definition),
      };
    }
    default:
      return { ...base, type: "open" };
  }
}

export const toCard = (row: CardRow): PracticeQuestion => ({
  type: "flashcard",
  topic: row.topic,
  difficulty: null,
  prompt: row.front,
  passage: null,
  back: row.back,
});

export function toAnswer(type: PracticeQuestion["type"], row: AnswerRow): PracticeAnswer {
  switch (type) {
    case "multiple-choice":
      return { type, selectedIndex: row.selected_index! };
    case "matching":
      return { type, matches: row.matches ?? [] };
    case "flashcard":
      return { type, rating: row.rating as CardRating };
    default:
      return { type, text: row.answer_text ?? "" };
  }
}

/** What is shown after answering. */
export function solutionOf(row: QuestionRow, answer: AnswerRow): PracticeSolution {
  switch (row.question_type) {
    case "multiple-choice":
      return {
        type: "multiple-choice",
        correctIndex: row.correct_index!,
        explanation: row.explanation!,
      };
    case "fill-blank":
      return {
        type: "fill-blank",
        answer: row.answers![0],
        explanation: row.explanation,
        isTypo: gradeBlank(row.answers!, answer.answer_text ?? "").isTypo,
      };
    case "matching":
      return { type: "matching", matches: correctMatches(pairsOf(row)) };
    default:
      return {
        type: "open",
        modelAnswer: row.model_answer!,
        rubric: rubricOf(row),
        grade: answer.feedback as unknown as OpenGrade | null,
      };
  }
}

/** The row to save for a question that the AI wrote. */
export function toQuestionInsert(
  id: string,
  userId: string,
  question: GeneratedQuestion,
): TablesInsert<"practice_questions"> {
  const base = {
    id,
    owner_id: userId,
    question_type: question.type,
    chapter_id: question.chapterId,
    lesson_id: question.lessonId,
    knowledge_concept_id: question.conceptId,
    topic: question.topic.slice(0, 200),
    difficulty: question.difficulty,
    prompt: question.prompt,
    fact_ids: question.factIds,
    passage: null,
    options: null,
    correct_index: null,
    explanation: null,
    rubric: null,
    model_answer: null,
    answers: null,
    pairs: null,
  };
  switch (question.type) {
    case "multiple-choice":
      return {
        ...base,
        passage: question.passage,
        options: question.options,
        correct_index: question.correctIndex,
        explanation: question.explanation,
      };
    case "open":
      return {
        ...base,
        passage: question.passage,
        rubric: question.criteria as unknown as Json,
        model_answer: question.modelAnswer,
      };
    case "fill-blank":
      return { ...base, answers: question.answers, explanation: question.explanation };
    case "matching":
      return { ...base, pairs: question.pairs as unknown as Json };
  }
}
