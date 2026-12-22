import "server-only";

import type { AskAi } from "@/server/ai/client";
import { gradeAnswers } from "@/server/questions/grade";
import type { Grade, QuestionCriterion, QuestionStatement } from "@/server/questions/types";
import type { WrittenExamFeedback, WrittenExamPart, WrittenExamQuestion } from "@/types/domain";

import { countedQuestions, finalGrade, isAnswered, toPoints } from "./score";

export interface ExamPaperQuestion extends WrittenExamQuestion {
  answer: { text: string; selected: number | null };
  correctIndex: number | null;
  criteria: QuestionCriterion[];
  modelAnswer: string | null;
  factIds: string[];
}
export interface QuestionGrade {
  questionId: string;
  counted: boolean;
  score: number;
  feedback: WrittenExamFeedback | null;
}
/** Finished grades of open answers, by question id. */
export type GradingDraft = Record<string, Grade>;

/** Long answers are graded in smaller groups, so that every one gets full attention. */
const ANSWERS_PER_REQUEST = 5;

/**
 * Grades a whole exam. Closed questions are compared with the key, open ones are judged by the
 * shared grader, and points and the final grade are computed here. Returns null when `canStart`
 * stopped the work before the end.
 */
export async function gradeExam({
  parts,
  questions,
  draft: saved,
  loadStatements,
  save,
  canStart,
  ask,
}: {
  parts: WrittenExamPart[];
  questions: ExamPaperQuestion[];
  draft: GradingDraft | null;
  loadStatements: (factIds: string[]) => Promise<QuestionStatement[]>;
  save: (draft: GradingDraft) => Promise<void>;
  canStart: () => boolean;
  ask: AskAi;
}): Promise<{ grade: number; answers: QuestionGrade[] } | null> {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const answered = (id: string) => {
    const { answer } = byId.get(id)!;
    return isAnswered(answer);
  };
  const counted = countedQuestions(parts, questions, answered);

  let draft = saved ?? {};
  // Extra answers get no points, so the free quota is not spent on them.
  const waiting = questions.filter(
    (question) =>
      question.type === "open" &&
      counted.has(question.id) &&
      answered(question.id) &&
      !draft[question.id],
  );
  while (waiting.length > 0) {
    if (!canStart()) return null;
    const batch = waiting.splice(0, ANSWERS_PER_REQUEST);
    const items = await Promise.all(
      batch.map(async (question) => ({
        id: question.id,
        prompt: question.prompt,
        passage: question.passage,
        criteria: question.criteria,
        modelAnswer: question.modelAnswer ?? "",
        statements: await loadStatements(question.factIds),
        answer: question.answer.text,
      })),
    );
    draft = { ...draft, ...(await gradeAnswers(items, ask, {})) };
    await save(draft);
  }

  const answers = questions.map((question): QuestionGrade => {
    const isCounted = counted.has(question.id);
    const base = { questionId: question.id, counted: isCounted };
    if (question.type === "multiple-choice") {
      const isRight =
        question.answer.selected !== null && question.answer.selected === question.correctIndex;
      return { ...base, score: isRight ? question.points : 0, feedback: null };
    }
    const grade = draft[question.id];
    if (!grade) return { ...base, score: 0, feedback: null };
    return {
      ...base,
      score: toPoints(grade.score, question.points),
      feedback: toFeedback(question, grade),
    };
  });
  return {
    grade: finalGrade(
      parts,
      answers.map((answer) => ({ isCounted: answer.counted, score: answer.score })),
    ),
    answers,
  };
}

function toFeedback(question: ExamPaperQuestion, grade: Grade): WrittenExamFeedback {
  const total = question.criteria.reduce((sum, criterion) => sum + criterion.points, 0) || 1;
  return {
    criteria: question.criteria.map((criterion, index) => {
      const result = grade.criteria[index];
      return {
        text: criterion.text,
        points: Math.round((criterion.points / total) * question.points * 10) / 10,
        met: result?.met ?? "none",
        evidence: result?.evidence || null,
        note: result?.note || null,
      };
    }),
    mistakes: grade.mistakes,
    improvements: grade.improvements,
    summary: grade.feedback,
  };
}
