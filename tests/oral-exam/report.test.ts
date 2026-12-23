import { describe, expect, it } from "vitest";

import { liveInstructions, liveSetup, toolResult } from "@/server/oral-exam/examiner";
import { orderQuestions, type PlannedQuestion } from "@/server/oral-exam/plan";
import { computeScores, toExchange } from "@/server/oral-exam/report";
import type { OpenExam } from "@/server/oral-exam/state";
import type { QuestionConcept } from "@/server/questions/types";
import type { OralExamTurn } from "@/types/domain";

const turn = (role: OralExamTurn["role"], text: string): OralExamTurn => ({
  key: text,
  position: 1,
  role,
  via: "voice",
  text,
  atSeconds: 0,
});

const question = (number: number): PlannedQuestion => ({
  number,
  skill: "definition",
  difficulty: 1,
  topic: `נושא ${number}`,
  prompt: `שאלה ${number}?`,
  passage: null,
  criteria: [{ text: `נקודה סודית ${number}`, points: 100 }],
  modelAnswer: `תשובה לדוגמה ${number}`,
  statements: [],
  lessonId: "l",
  chapterId: "c",
});

describe("the exchange that is graded", () => {
  it("keeps the first answer apart from the answers to follow-ups", () => {
    const exchange = toExchange([
      turn("examiner", "מה זה?"),
      turn("student", "ראשית"),
      turn("student", "ועוד"),
      turn("examiner", "תוכלו להרחיב?"),
      turn("student", "כן"),
    ]);
    expect(exchange).toEqual({
      answer: "ראשית\nועוד",
      followUps: [{ prompt: "תוכלו להרחיב?", answer: "כן" }],
    });
  });

  it("is empty when nothing was answered", () => {
    expect(toExchange([turn("examiner", "מה זה?")])).toEqual({ answer: "", followUps: [] });
  });
});

describe("the scores", () => {
  const grade = (score: number, application: number | null, clarity: number) => ({
    grade: {
      score,
      dimensions: {
        knowledge: score,
        understanding: score,
        accuracy: score,
        terminology: score,
        application,
        completeness: score,
        relevance: score,
      },
      extra: { clarity },
    } as Parameters<typeof computeScores>[0][number]["grade"],
  });

  it("counts every question the same, and a category only where it was tested", () => {
    const { overall, categories } = computeScores([grade(100, null, 50), grade(50, 40, 100)]);
    expect(overall).toBe(75);
    expect(categories).toMatchObject({ knowledge: 75, application: 40, clarity: 75 });
  });
});

describe("what is ordered", () => {
  it("covers every kind of question and spreads over the concepts", () => {
    const concepts = Array.from({ length: 30 }, (_, i) => ({
      id: `c${i}`,
      statements: [{}, {}],
    })) as unknown as QuestionConcept[];
    for (const mode of ["short", "standard", "full"] as const) {
      const specs = orderQuestions(mode, concepts);
      expect(new Set(specs.map((spec) => spec.skill)).size).toBe(6);
      expect(new Set(specs.map((spec) => spec.conceptId)).size).toBe(Math.min(30, specs.length));
    }
  });
});

describe("the live examiner", () => {
  const exam = {
    state: { mode: "short", prompt: "שאלה 2?", isFinished: false },
    plan: [question(1), question(2), question(3)],
    asked: [{ number: null }, { number: 1 }, { number: 2 }],
  } as unknown as OpenExam;

  it("knows only the questions that are still open", () => {
    const text = liveInstructions(exam, [turn("student", "מה שנאמר קודם")]);
    expect(text).not.toContain("נקודה סודית 1");
    expect(text).toContain("נקודה סודית 2");
    expect(text).toContain("נקודה סודית 3");
    expect(text).toContain("מה שנאמר קודם");
    expect(text).toContain("[resume]");
  });

  it("never holds a model answer that it could give away", () => {
    expect(JSON.stringify(liveSetup("m", exam, []))).not.toContain("תשובה לדוגמה");
  });

  it("gets the next question from the server without its key points", () => {
    const result = toolResult({ type: "ask", number: 3 }, exam.plan);
    expect(result).toMatchObject({ action: "ask", question: "שאלה 3?" });
    expect(JSON.stringify(result)).not.toContain("סודית");
  });
});
