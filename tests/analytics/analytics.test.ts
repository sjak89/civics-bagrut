import { expect, test } from "vitest";

import {
  analyzeTopics,
  chapterTrends,
  openQuestionAdvice,
  type Result,
} from "@/server/analytics/mastery";
import {
  isStepDone,
  makePlan,
  planStepSchema,
  type PlanInput,
  type PlanProgress,
  type StoredStep,
} from "@/server/analytics/plan";
import {
  examAdvice,
  recommend,
  type Evidence,
  type LessonFact,
} from "@/server/analytics/recommend";

const chapterTitles = new Map([
  ["law", "שלטון החוק"],
  ["rights", "זכויות האדם"],
]);
let clock = Date.parse("2026-12-01T10:00:00Z");

/** Results in the order in which they were given. */
const answers = (scores: number[], values: Partial<Result> = {}): Result[] =>
  scores.map((score) => {
    clock += 60_000;
    return {
      source: "practice",
      itemId: String(clock),
      at: new Date(clock).toISOString(),
      chapterId: "law",
      lessonId: null,
      topic: "עקרון שלטון החוק",
      format: "multiple-choice",
      score,
      knowledge: null,
      application: null,
      ...values,
    };
  });
const topicOf = (results: Result[]) => analyzeTopics(results, chapterTitles)[0];

const lesson = (id: string, values: Partial<LessonFact> = {}): LessonFact => ({
  id,
  chapterId: "law",
  title: `שיעור ${id}`,
  minutes: 12,
  isCompleted: false,
  hasMaterial: true,
  checkScore: null,
  ...values,
});

/* ---------- Weak topics ---------- */

test("one wrong answer never makes a topic weak", () => {
  expect(topicOf(answers([0])).level).toBe("unknown");
  expect(topicOf(answers([0, 0])).level).toBe("unknown");
  // The average is below 70, but only one answer was wrong.
  expect(topicOf(answers([0, 100, 100])).level).toBe("medium");
});

test("several wrong answers make a topic weak, and later right answers repair it", () => {
  const weak = answers([100, 0, 40]);
  expect(topicOf(weak)).toMatchObject({ level: "weak", score: 46, recent: 3, recentWrong: 2 });
  const repaired = topicOf([...weak, ...answers([100, 100, 90, 100, 100])]);
  expect(repaired).toMatchObject({ level: "strong", answers: 8, wrongAnswers: 2 });
});

test("an average just below 70 is not rounded up to a pass", () => {
  expect(topicOf(answers([69, 69, 70]))).toMatchObject({ level: "weak", score: 69 });
});

test("practice and exams count together, also when a topic is written differently", () => {
  const topics = analyzeTopics(
    [
      ...answers([0], { topic: "האו״ם" }),
      ...answers([20], { topic: 'האו"ם', source: "oral", format: "oral" }),
      ...answers([30], { topic: "האו״ם ", source: "written", format: "open" }),
    ],
    chapterTitles,
  );
  expect(topics).toHaveLength(1);
  expect(topics[0]).toMatchObject({ level: "weak", answers: 3 });
});

test("topics of chapters that do not exist are left out", () => {
  expect(analyzeTopics(answers([0, 0, 0], { chapterId: null }), chapterTitles)).toEqual([]);
  expect(analyzeTopics(answers([0, 0, 0], { chapterId: "gone" }), chapterTitles)).toEqual([]);
});

/* ---------- Recommendations ---------- */

const evidence = (results: Result[], values: Partial<Evidence> = {}): Evidence => ({
  results,
  topics: analyzeTopics(results, chapterTitles),
  chapterTitles,
  lessons: [],
  mistakes: { open: 0, repeated: 0 },
  cardsDue: 0,
  gaps: [],
  exam: null,
  ...values,
});
const titles = (value: Evidence) => recommend(value).map((item) => item.title);

test("without saved results there are no recommendations", () => {
  expect(recommend(evidence([]))).toEqual([]);
  expect(recommend(evidence(answers([0])))).toEqual([]);
});

test("a weak topic is recommended with the results that show it", () => {
  const results = answers([0, 100, 0], { lessonId: "law-1" });
  const [item] = recommend(evidence(results, { lessons: [lesson("law-1")] }));
  expect(item).toMatchObject({
    title: "כדאי לחזור על עקרון שלטון החוק.",
    reason: "ממוצע 33 ב־3 התשובות האחרונות. ב־2 מהן הציון היה נמוך מ־70.",
    action: { type: "link", href: "/learn/law/law-1" },
  });
  const [practice] = recommend(evidence(results));
  expect(practice.action).toMatchObject({
    type: "round",
    input: { chapterId: "law", topic: "עקרון שלטון החוק" },
  });
});

test("knowing a definition without using it is told apart from not knowing it", () => {
  const results = [
    ...answers([100, 90], { knowledge: 95 }),
    ...answers([30, 40], { application: 35, format: "open" }),
  ];
  const [item] = recommend(evidence(results));
  expect(item).toMatchObject({
    kind: "apply",
    title: "אתה מבין את ההגדרה של עקרון שלטון החוק, אבל מתקשה ליישם אותה.",
    reason: "ציון ממוצע של 95 בהצגת המושג, ו־35 ביישום שלו על מקרה.",
    action: { type: "round", input: { mode: "open", difficulty: 3 } },
  });
});

test("a clear improvement is told, and a small one is not", () => {
  const better = answers([40, 50, 40, 50, 40, 90, 80, 90, 80, 90], { chapterId: "rights" });
  expect(chapterTrends(better)).toEqual([{ chapterId: "rights", before: 44, after: 86 }]);
  expect(titles(evidence(better))).toContain("השתפרת מאוד בנושא זכויות האדם.");
  const same = answers([70, 70, 70, 70, 70, 80, 80, 80, 80, 80], { chapterId: "rights" });
  expect(chapterTrends(same)).toEqual([]);
  expect(
    titles(evidence([...better].map((item, i) => ({ ...item, at: better[9 - i].at })))),
  ).toContain("הציונים בנושא זכויות האדם ירדו.");
});

test("open questions are recommended when they are weak or hardly practised", () => {
  const closed = answers([100, 90, 100]);
  expect(openQuestionAdvice(closed)).toBeNull();
  const low = [...closed, ...answers([50, 40, 60], { format: "open" })];
  expect(openQuestionAdvice(low)).toEqual({ type: "low", open: 50, closed: 97 });
  expect(titles(evidence(low))).toContain("מומלץ לתרגל שאלות פתוחות.");
  expect(openQuestionAdvice(answers(Array(12).fill(100)))).toMatchObject({ type: "rare", open: 0 });
});

test("mistakes, cards and gaps are recommended only from a certain amount", () => {
  const few = { mistakes: { open: 4, repeated: 0 }, cardsDue: 4 };
  expect(recommend(evidence([], few))).toEqual([]);
  const many = recommend(
    evidence([], {
      mistakes: { open: 4, repeated: 2 },
      cardsDue: 6,
      gaps: [{ dimension: "terminology", times: 3, answers: 5, average: 40 }],
    }),
  );
  expect(many.map((item) => item.kind)).toEqual(["mistakes", "flashcards", "rubric"]);
});

test("a whole exam is recommended after enough lessons, and not again right after one", () => {
  const now = new Date("2026-12-22T10:00:00Z");
  const base = { daysLeft: null, lastOral: null, lastWritten: null, now };
  const done = lesson("a", { isCompleted: true });
  expect(examAdvice({ ...base, lessons: [lesson("a")] })).toBeNull();
  expect(examAdvice({ ...base, lessons: [done, lesson("b"), lesson("c")] })).toBeNull();
  expect(
    examAdvice({ ...base, lessons: [done, lesson("b"), lesson("c")], daysLeft: 20 }),
  ).toMatchObject({ type: "written" });
  const lastWritten = "2026-12-20T10:00:00Z";
  expect(examAdvice({ ...base, lessons: [done], lastWritten })).toMatchObject({ type: "oral" });
  expect(examAdvice({ ...base, lessons: [done], lastWritten, lastOral: lastWritten })).toBeNull();
});

/* ---------- The plan of a day ---------- */

const planInput = (values: Partial<PlanInput> = {}): PlanInput => ({
  today: "2026-12-22",
  daysLeft: null,
  goalMinutes: 30,
  days: [],
  lessons: [lesson("1"), lesson("2"), lesson("3")],
  topics: [],
  cards: { due: 0, fresh: 0 },
  openMistakes: 0,
  needsOpenQuestions: false,
  exam: null,
  ...values,
});
const ids = (plan: { steps: StoredStep[] }) => plan.steps.map((step) => step.id);
const minutesOf = (plan: { steps: StoredStep[] }) =>
  plan.steps.reduce((sum, step) => sum + step.minutes, 0);
const weakTopic = (name: string) =>
  analyzeTopics(answers([0, 0, 0], { topic: name }), chapterTitles)[0];

test("a new student without material is asked for material first", () => {
  const plan = makePlan(planInput({ lessons: [lesson("1", { hasMaterial: false })] }));
  expect(ids(plan)[0]).toBe("materials");
  expect(ids(plan)).not.toContain("lesson 1");
});

test("the plan has the next lesson, weak topics and due cards, and fits the goal", () => {
  const plan = makePlan(
    planInput({ topics: [weakTopic("סובלנות")], cards: { due: 12, fresh: 0 }, openMistakes: 8 }),
  );
  expect(ids(plan)).toEqual(["flashcards", "lesson 1", "topic law סובלנות", "mistakes"]);
  expect(minutesOf(plan)).toBeLessThanOrEqual(30 * 1.15);
  expect(plan.steps.map((step) => planStepSchema.parse(step))).toEqual(plan.steps);
});

test("completed lessons and lessons without material are not planned", () => {
  const plan = makePlan(
    planInput({
      lessons: [
        lesson("1", { isCompleted: true }),
        lesson("2", { hasMaterial: false }),
        lesson("3"),
      ],
    }),
  );
  expect(ids(plan)).toContain("lesson 3");
  expect(ids(plan).filter((id) => id.startsWith("lesson"))).toHaveLength(1);
});

test("a near exam makes room for more lessons a day", () => {
  const lessons = Array.from({ length: 20 }, (_, i) => lesson(String(i)));
  const plan = makePlan(planInput({ lessons, daysLeft: 17, goalMinutes: 60 }));
  expect(ids(plan).filter((id) => id.startsWith("lesson"))).toHaveLength(2);
  expect(plan.note).toBe("17 ימים לבגרות, ונשארו 20 שיעורים עם חומר.");
});

test("many weak topics come before new material", () => {
  const topics = ["א", "ב", "ג"].map(weakTopic);
  expect(ids(makePlan(planInput({ topics })))[0]).toMatch(/^topic/);
});

test("the length follows what the student really does", () => {
  const days = ["18", "19", "20", "21"].map((day) => ({
    date: `2026-12-${day}`,
    seconds: 15 * 60,
    actions: 1,
  }));
  const plan = makePlan(planInput({ goalMinutes: 60, days }));
  expect(plan.minutes).toBe(20);
  expect(plan.note).toContain("למדת בערך 15 דקות ביום");
  const back = makePlan(planInput({ days: [{ date: "2026-12-10", seconds: 600, actions: 0 }] }));
  expect(back.note).toBe("חוזרים אחרי הפסקה של 12 ימים.");
});

test("a step is done when the saved data says so", () => {
  const progress = (values: Partial<PlanProgress> = {}): PlanProgress => ({
    completedLessons: new Set(),
    practice: [],
    rounds: [],
    cardRatings: 0,
    hasMaterial: true,
    oralExams: 0,
    writtenExams: 0,
    ...values,
  });
  const plan = makePlan(
    planInput({ topics: [weakTopic("סובלנות")], cards: { due: 10, fresh: 0 } }),
  );
  const [cards, first, topic] = plan.steps;
  expect(plan.steps.some((step) => isStepDone(step, progress()))).toBe(false);
  expect(isStepDone(first, progress({ completedLessons: new Set(["1"]) }))).toBe(true);
  expect(isStepDone(cards, progress({ cardRatings: 5 }))).toBe(false);
  expect(isStepDone(cards, progress({ cardRatings: 6 }))).toBe(true);
  const answer = (name: string) => ({ topic: name, format: "open" });
  expect(isStepDone(topic, progress({ practice: Array(5).fill(answer("אחר")) }))).toBe(false);
  expect(isStepDone(topic, progress({ practice: Array(3).fill(answer("סובלנות")) }))).toBe(true);
});
