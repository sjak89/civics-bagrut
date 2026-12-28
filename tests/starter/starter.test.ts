import { describe, expect, it } from "vitest";

import { conceptKey } from "@/server/ai/merge";
import { FOREIGN_LETTER } from "@/server/lessons/write";
import { buildStarterMaterial, STARTER_LESSONS } from "@/server/starter/build";

interface Fact {
  id: string;
}
interface Question {
  question_type: string;
  prompt: string;
  difficulty: number;
  options?: string[];
  correct_index?: number;
  rubric?: { points: number }[];
  pairs?: { term: string; definition: string }[];
  fact_ids: string[];
}

const syllabus = STARTER_LESSONS.map(({ id }) => ({
  id,
  title: id,
  chapterId: id.replace(/-\d+$/, ""),
  chapterTitle: id.replace(/-\d+$/, ""),
}));
const { material } = buildStarterMaterial("11111111-1111-1111-1111-111111111111", syllabus);
const questions = material.questions as Question[];
const known = new Set((material.facts as Fact[]).map((fact) => fact.id));

describe("the starter material", () => {
  it("has every part of all 51 lessons", () => {
    expect(new Set(STARTER_LESSONS.map((lesson) => lesson.id)).size).toBe(51);
    for (const lesson of STARTER_LESSONS) {
      expect(lesson.intro, lesson.id).not.toBe("");
      expect(lesson.concepts.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(
        lesson.concepts.every((concept) => concept.statements.length > 0),
        lesson.id,
      ).toBe(true);
      expect(lesson.simple.length, lesson.id).toBeGreaterThan(0);
      expect(lesson.quiz.length, lesson.id).toBe(3);
      expect(lesson.examQuestions.length, lesson.id).toBe(1);
      expect(lesson.examQuestions[0].criteria.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(lesson.examQuestions[0].answer, lesson.id).not.toBe("");
      expect(FOREIGN_LETTER.test(JSON.stringify(lesson)), lesson.id).toBe(false);
    }
  });

  it("names every concept once, because a student has one concept of each name", () => {
    const names = STARTER_LESSONS.flatMap((lesson) => lesson.concepts.map(({ name }) => name));
    const keys = names.map(conceptKey);
    expect(names.filter((name, index) => keys.indexOf(conceptKey(name)) !== index)).toEqual([]);
  });

  it("writes valid questions that rest on its own facts", () => {
    for (const question of questions) {
      expect(question.fact_ids.length).toBeGreaterThan(0);
      expect(question.fact_ids.every((id) => known.has(id))).toBe(true);
      if (question.question_type === "multiple-choice") {
        expect(new Set(question.options).size, question.prompt).toBe(4);
        expect(question.options![question.correct_index!]).toBeTruthy();
      }
      if (question.question_type === "open") {
        expect(question.rubric!.reduce((sum, item) => sum + item.points, 0)).toBe(100);
      }
      if (question.question_type === "fill-blank") {
        expect(question.prompt.split("____")).toHaveLength(2);
      }
      if (question.question_type === "matching") {
        expect(question.pairs!.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("keeps the correct option of each question, in changing places", () => {
    const quiz = STARTER_LESSONS.flatMap((lesson) => lesson.quiz);
    const closed = questions.filter((item) => item.question_type === "multiple-choice");
    closed.forEach((item, index) =>
      expect(item.options![item.correct_index!]).toBe(quiz[index].options[0]),
    );
    expect(new Set(closed.map((item) => item.correct_index)).size).toBe(4);
  });

  it("has enough questions of every type and level for a round without the AI", () => {
    for (const type of ["multiple-choice", "open", "fill-blank", "matching"]) {
      for (const difficulty of [1, 2, 3]) {
        const count = questions.filter(
          (item) => item.question_type === type && item.difficulty === difficulty,
        ).length;
        expect(count, `${type} ${difficulty}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});
