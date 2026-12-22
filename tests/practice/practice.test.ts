import { expect, test } from "vitest";

import { gradeNow } from "@/server/practice/answers";
import {
  correctMatches,
  definitionOrder,
  gradeBlank,
  gradeMatches,
} from "@/server/practice/closed";
import { planRound } from "@/server/practice/plan";
import type { QuestionRow } from "@/server/practice/questions";
import { cardsByUrgency } from "@/server/practice/rounds";
import { scheduleCard, type CardState } from "@/server/practice/schedule";
import { findGaps } from "@/services/supabase/practice";
import type { OpenGrade } from "@/types/domain";

/* ---------- Spaced repetition ---------- */

const day = (date: string) => new Date(`${date}T10:00:00+02:00`);

/** Reviews a card each time it is due, always with the same rating. */
function reviewWhenDue(rating: "known" | "almost" | "unknown", times: number, exam = "") {
  const intervals: number[] = [];
  let state: CardState | null = null;
  let now = day("2026-12-01");
  for (let i = 0; i < times; i++) {
    state = scheduleCard(state, rating, now, exam);
    intervals.push(state.intervalDays);
    now = new Date(state.dueAt.getTime() + 3_600_000);
  }
  return { intervals, state: state! };
}

test("a card that is known comes back later each time", () => {
  const { intervals } = reviewWhenDue("known", 5);
  expect(intervals.slice(0, 3)).toEqual([2, 5, 13]);
  expect(intervals[3]).toBeGreaterThan(intervals[2]);
  expect(intervals[4]).toBe(60);
});

test("a card that is almost known comes back tomorrow, and an unknown one in this sitting", () => {
  expect(reviewWhenDue("almost", 3).intervals).toEqual([1, 1, 1]);
  const now = day("2026-12-01");
  expect(scheduleCard(null, "unknown", now).dueAt.getTime() - now.getTime()).toBe(600_000);
});

test("forgetting starts over and makes the card come back more often afterwards", () => {
  const { state } = reviewWhenDue("known", 3);
  const forgotten = scheduleCard(state, "unknown", state.dueAt);
  expect(forgotten).toMatchObject({ streak: 0, intervalDays: 0, lapses: 1 });
  expect(forgotten.ease).toBeLessThan(state.ease);
  expect(scheduleCard(forgotten, "known", forgotten.dueAt).intervalDays).toBe(2);
});

test("the ease never leaves its bounds", () => {
  expect(reviewWhenDue("unknown", 20).state.ease).toBeCloseTo(1.3);
  expect(reviewWhenDue("known", 20).state.ease).toBeLessThanOrEqual(3);
});

test("practising a card again before it is due does not push it away", () => {
  const first = scheduleCard(null, "known", day("2026-12-01"));
  const again = scheduleCard(first, "known", new Date(day("2026-12-01").getTime() + 60_000));
  expect(again.intervalDays).toBe(2);
  expect(again.streak).toBe(1);
});

test("no card waits until after the exam", () => {
  expect(reviewWhenDue("known", 4, "2026-12-15").intervals.every((days) => days <= 13)).toBe(true);
  expect(scheduleCard(null, "known", day("2026-12-14"), "2026-12-15").intervalDays).toBe(1);
  expect(scheduleCard(null, "known", day("2026-12-20"), "2026-12-15").intervalDays).toBe(2);
});

test("cards that are due go first, then new ones, then the rest", () => {
  const card = (id: string, due: string | null, owner_id: string | null = "me") => ({
    id,
    owner_id,
    review: due && { due_at: due },
  });
  const order = cardsByUrgency(
    [
      card("later", "2027-01-01T00:00:00Z"),
      card("shared", null, null),
      card("new", null),
      card("due", "2026-12-02T00:00:00Z"),
      card("overdue", "2026-11-01T00:00:00Z"),
    ] as { id: string; owner_id: string | null; review: { due_at: string } | null }[],
    new Date("2026-12-03T00:00:00Z"),
  );
  expect(order.map(({ id }) => id)).toEqual(["overdue", "due", "new", "shared", "later"]);
});

/* ---------- Answers with one solution ---------- */

test("a missing term is accepted with the article, other spacing and a small typo", () => {
  const answers = ["הפרדת רשויות", "עקרון הפרדת הרשויות"];
  expect(gradeBlank(answers, " הפרדת  הרשויות. ")).toEqual({ isCorrect: true, isTypo: false });
  expect(gradeBlank(answers, "הפרדת רשיות")).toEqual({ isCorrect: true, isTypo: true });
  expect(gradeBlank(answers, "ריבוי רשויות").isCorrect).toBe(false);
  expect(gradeBlank(answers, "").isCorrect).toBe(false);
  // Short words are often other words.
  expect(gradeBlank(["חוק"], "חוג").isCorrect).toBe(false);
});

const pairs = ["פלורליזם", "סובלנות", "הסכמיות", "ריבונות"].map((term, index) => ({
  term,
  definition: `הגדרה ${"אבגד"[index]}`,
}));

test("matching gives a share of the points, and only a full match is right", () => {
  const correct = correctMatches(pairs);
  expect(correct.map((place) => definitionOrder(pairs)[place])).toEqual([0, 1, 2, 3]);
  expect(gradeMatches(pairs, correct)).toEqual({ score: 100, isCorrect: true });
  const swapped = [correct[1], correct[0], correct[2], correct[3]];
  expect(gradeMatches(pairs, swapped)).toEqual({ score: 50, isCorrect: false });
});

const row = (values: Partial<QuestionRow>) => ({
  card: null,
  question: {
    id: "q",
    difficulty: 1,
    topic: "",
    prompt: "",
    passage: null,
    options: null,
    correct_index: null,
    explanation: null,
    rubric: null,
    model_answer: null,
    answers: null,
    pairs: null,
    fact_ids: [],
    question_type: "",
    ...values,
  },
});

test("the server grades by the saved solution and refuses answers of another shape", () => {
  const choice = row({ question_type: "multiple-choice", options: ["א", "ב"], correct_index: 1 });
  expect(gradeNow(choice, { type: "multiple-choice", selectedIndex: 1 })).toMatchObject({
    score: 100,
    is_correct: true,
  });
  expect(gradeNow(choice, { type: "multiple-choice", selectedIndex: 0 })).toMatchObject({
    score: 0,
    is_correct: false,
  });
  expect(() => gradeNow(choice, { type: "multiple-choice", selectedIndex: 2 })).toThrow();
  expect(() => gradeNow(choice, { type: "flashcard", rating: "known" })).toThrow();
  const matching = row({ question_type: "matching", pairs });
  for (const matches of [
    [0, 1],
    [0, 0, 1, 2],
    [0, 1, 2, 4],
  ]) {
    expect(() => gradeNow(matching, { type: "matching", matches })).toThrow();
  }
  // An open answer is saved first and has no score until the AI has read it.
  expect(gradeNow(row({ question_type: "open" }), { type: "open", text: "תשובה" })).toMatchObject({
    status: "waiting",
    score: null,
    is_correct: null,
  });
});

/* ---------- Rounds ---------- */

test("a mixed round has every type, and an even climb in difficulty", () => {
  const types = new Set(planRound("mixed", 10, null).map((slot) => slot.type));
  expect([...types].sort()).toEqual([
    "fill-blank",
    "flashcard",
    "matching",
    "multiple-choice",
    "open",
  ]);
  const climb = planRound("open", 5, null).map((slot) => slot.difficulty);
  expect(climb).toEqual([...climb].sort());
  expect(new Set(climb)).toEqual(new Set([1, 2, 3]));
  expect(planRound("matching", 5, 3).every((slot) => slot.difficulty === 3)).toBe(true);
  expect(planRound("flashcards", 5, 3).every((slot) => slot.difficulty === null)).toBe(true);
});

/* ---------- Recurring gaps ---------- */

const grade = (application: number | null, accuracy = 100) =>
  ({
    dimensions: {
      accuracy,
      understanding: 100,
      terminology: 100,
      relevance: 100,
      knowledge: 100,
      completeness: 80,
      application,
    },
  }) as OpenGrade;

test("a gap is something that most of the last answers were missing", () => {
  expect(findGaps([grade(0), grade(50), grade(25), grade(100)])).toEqual([
    { dimension: "application", times: 3, answers: 4, average: 44 },
  ]);
  expect(findGaps([grade(0), grade(0)])).toEqual([]);
  // Questions that do not ask for it say nothing about it.
  expect(findGaps([grade(0), grade(0), grade(0), grade(null), grade(null)])).toHaveLength(1);
});
