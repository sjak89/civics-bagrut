import { describe, expect, it } from "vitest";

import { liveInstructions, liveSetup, toolResult } from "@/server/oral-exam/examiner";
import {
  chooseQuestions,
  type BagrutQuestion,
  type PlannedQuestion,
} from "@/server/oral-exam/plan";
import { computeScores, toExchange } from "@/server/oral-exam/report";
import type { OpenExam } from "@/server/oral-exam/state";
import { firstQuestion, SKILLS } from "@/server/oral-exam/steps";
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
  source: "קיץ",
  explanation: `הסבר ${number}`,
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

describe("the chosen questions", () => {
  const bank: BagrutQuestion[] = SKILLS.flatMap((skill, kind) =>
    Array.from({ length: 8 }, (_, i) => ({
      ...question(kind * 8 + i),
      skill,
      topic: `נושא ${i}`,
      lessonId: i % 2 ? "studied" : "other",
    })),
  );
  const choose = (change: Partial<Parameters<typeof chooseQuestions>[0]> = {}) =>
    chooseQuestions({ mode: "short", bank, recent: [], lessonIds: new Set(), ...change });

  it("have every kind, once each, in every length", () => {
    for (const mode of ["short", "standard", "full"] as const) {
      const chosen = choose({ mode });
      expect(new Set(chosen.map(({ skill }) => skill)).size).toBe(6);
      expect(new Set(chosen.map(({ prompt }) => prompt)).size).toBe(chosen.length);
      expect(chosen.map(({ number }) => number)).toEqual(chosen.map((_, i) => i + 1));
    }
  });

  it("leave out what was asked lately, as long as there is something else", () => {
    const recent = choose().map(({ prompt }) => `מקרה\n${prompt}`);
    expect(choose({ recent }).some(({ prompt }) => recent.includes(`מקרה\n${prompt}`))).toBe(false);
    expect(
      choose({ bank: bank.slice(0, 6), recent: bank.map(({ prompt }) => prompt) }),
    ).toHaveLength(6);
  });

  it("come first from the lessons that the student has material on", () => {
    const chosen = choose({ lessonIds: new Set(["studied"]) });
    expect(chosen.every(({ lessonId }) => lessonId === "studied")).toBe(true);
  });

  it("start with one that is known by heart", () => {
    expect(firstQuestion("short", choose()).skill).toBe("definition");
  });
});

describe("the live examiner", () => {
  const exam = {
    state: { mode: "short", prompt: "שאלה 2?", isFinished: false, withHelp: false },
    plan: [question(1), question(2), question(3)],
    asked: [{ number: null }, { number: 1 }, { number: 2 }],
  } as unknown as OpenExam;

  it("knows only the questions that are still open", () => {
    const text = liveInstructions(exam, [turn("student", "מה שנאמר קודם")]);
    expect(text).not.toContain("נקודה סודית 1");
    expect(text).toContain("נקודה סודית 2");
    expect(text).toContain("נקודה סודית 3");
    // Its words come with the decision of the server, together with the screen.
    expect(text).toContain("שאלה 2?");
    expect(text).not.toContain("שאלה 3?");
    expect(text).toContain("מה שנאמר קודם");
    expect(text).toContain("[resume]");
  });

  it("explains an answer only in an examination with help", () => {
    expect(liveInstructions(exam, [])).not.toContain("[explain]");
    const helped = { ...exam, state: { ...exam.state, withHelp: true } };
    expect(liveInstructions(helped, [])).toContain("[explain]");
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
