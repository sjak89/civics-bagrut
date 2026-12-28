import { describe, expect, it } from "vitest";

import type { AskAi } from "@/server/ai/client";
import type { ExamSettings } from "@/features/simulator/schemas";
import { planExam } from "@/server/exams/blueprint";
import { composeExam, planBatches, withArgumentTask, type ExamDraft } from "@/server/exams/compose";
import { gradeExam, type ExamPaperQuestion } from "@/server/exams/grade";
import { countedQuestions, finalGrade, reviewTopics, toPoints } from "@/server/exams/score";
import { createCopyCheck, looksLikeExam, styleNotes } from "@/server/exams/style";
import type { QuestionSource } from "@/server/questions/types";

const settings: ExamSettings = {
  format: "full",
  style: "open",
  difficulty: "varied",
  chapterIds: [],
  timing: "standard",
};

describe("the structure of an exam", () => {
  it("always adds up to 100 points and offers at least what it requires", () => {
    for (const format of ["full", "short"] as const) {
      for (const style of ["open", "mixed"] as const) {
        const plan = planExam({ ...settings, format, style }, []);
        expect(plan.parts.reduce((sum, part) => sum + part.points, 0)).toBe(100);
        plan.parts.forEach((part, partIndex) =>
          part.groups.forEach((group, index) => {
            const slots = plan.slots.filter(
              (slot) => slot.part === partIndex && slot.group === index,
            );
            expect(slots.length).toBeGreaterThanOrEqual(group.required);
            expect(slots.every((slot) => slot.points === group.points)).toBe(true);
          }),
        );
        expect(plan.slots.some((slot) => slot.kind === "closed")).toBe(style === "mixed");
      }
    }
  });

  it("follows questionnaire 34271 in the full exam", () => {
    const plan = planExam(settings, []);
    expect(plan.minutes).toBe(150);
    expect(plan.parts.map((part) => part.points)).toEqual([18, 22, 32, 28]);
  });

  it("applies the chosen time, level and chapters", () => {
    expect(planExam({ ...settings, timing: "extended" }, []).minutes).toBe(188);
    expect(planExam({ ...settings, timing: "none" }, []).minutes).toBeNull();
    const hard = planExam({ ...settings, difficulty: "hard" }, ["דמוקרטיה"]);
    expect(new Set(hard.slots.map((slot) => slot.difficulty))).toEqual(new Set([3]));
    expect(hard.title).toBe("בחינה מלאה: דמוקרטיה");
  });
});

const lessons = Array.from({ length: 12 }, (_, index) => ({
  id: `lesson-${index}`,
  chapterId: `chapter-${index % 4}`,
}));

/** Counted across writers, because a repeated question is refused. */
let written = 0;

/** An AI that answers every order, except those that `skip` chooses. */
function writer(skip: (order: number, request: number) => boolean = () => false) {
  let requests = 0;
  const texts: string[] = [];
  const ask = (async (request) => {
    requests++;
    written++;
    texts.push(request.text);
    const orders = [
      ...request.text.split("Orders:\n")[1].matchAll(/^(\d+)\. (open|multiple_choice), (.*)$/gm),
    ].filter(([, number]) => !skip(Number(number), requests));
    const base = ([, number, , rest]: string[]) => ({
      number: Number(number),
      question: `שאלה ${"אבגדהוזחטיכלמנ"[Number(number)].repeat(3)} בבקשה ${"קרשתסעפצ"[written % 8].repeat(4)}`,
      passage: rest.includes("no passage") ? null : "קטע על אירוע בעיר.",
      sources: [1],
    });
    return request.schema.parse({
      open: orders
        .filter((order) => order[2] === "open")
        .map((order) => ({
          ...base(order),
          criteria: Array.from({ length: order[3].split("points, ").length - 1 || 2 }, () => ({
            text: "הצגת המושג",
            kind: "knowledge",
            points: 50,
            in_model_answer: "שלטון החוק חל על כולם באופן שווה.",
          })),
          model_answer: "שלטון החוק חל על כולם באופן שווה.",
        })),
      multiple_choice: orders
        .filter((order) => order[2] === "multiple_choice")
        .map((order) => ({
          ...base(order),
          options: ["שלטון החוק חל על כולם", "שלטון המיעוט", "אין חוק", "רק הממשלה"],
          correct_option: 1,
          explanation: "שלטון החוק חל על כולם באופן שווה.",
        })),
    });
  }) as AskAi;
  return { ask, texts, count: () => requests };
}

const loadSource = async (lessonIds: string[]): Promise<QuestionSource> => ({
  concepts: lessonIds.map((id) => ({
    id: `concept-${id}`,
    name: `מושג ${id}`,
    chapterId: "rule-of-law",
    lessonId: id,
    lessonTitle: "שיעור",
    isDefined: true,
    statements: [
      { text: "שלטון החוק חל על כולם באופן שווה.", quotes: [], factIds: [`fact-${id}`] },
    ],
  })),
});

const compose = (
  values: Partial<Parameters<typeof composeExam>[0]>,
  plan = planExam(settings, []),
) =>
  composeExam({
    draft: { slots: plan.slots },
    parts: plan.parts,
    lessons,
    avoid: [],
    style: undefined,
    isCopied: () => false,
    loadSource,
    save: async () => {},
    canStart: () => true,
    ask: writer().ask,
    ...values,
  });

describe("writing an exam", () => {
  it("spreads the parts over the chapters, and keeps the long text in one", () => {
    const { slots } = planExam(settings, []);
    const batches = planBatches(slots, lessons);
    expect(batches.flatMap((batch) => batch.slots)).toEqual(slots.map((_, index) => index));
    const chaptersOf = (index: number) =>
      new Set(
        batches[index].lessonIds.map((id) => lessons.find((item) => item.id === id)!.chapterId),
      );
    expect(chaptersOf(0).size).toBe(3);
    expect(chaptersOf(2).size).toBe(1);
  });

  it("works with a single lesson", () => {
    const { slots } = planExam(settings, []);
    for (const batch of planBatches(slots, [lessons[0]])) {
      expect(batch.lessonIds).toEqual(["lesson-0"]);
    }
  });

  it("fills every place with one request for each part", async () => {
    const ai = writer();
    const places = await compose({ ask: ai.ask });
    expect(places).toHaveLength(15);
    expect(ai.count()).toBe(4);
    for (const { slot, question } of places!) {
      expect(question.type).toBe("open");
      expect(question.passage !== null).toBe(slot.kind === "event" || slot.kind === "text");
    }
  });

  it("asks to present only what the material defines, from different lessons", async () => {
    const ai = writer();
    const concept = (lessonId: string, name: string, isDefined: boolean) => ({
      id: `${lessonId}-${name}`,
      name: `${name} ${lessonId}`,
      chapterId: "rule-of-law",
      lessonId,
      lessonTitle: "שיעור",
      isDefined,
      statements: [{ text: `${name} חל על כולם.`, quotes: [], factIds: [`${lessonId}-${name}`] }],
    });
    await compose({
      ask: ai.ask,
      loadSource: async (ids) => ({
        concepts: ids.flatMap((id) => [
          concept(id, "כותרת", false),
          concept(id, "ראשון", true),
          concept(id, "שני", true),
        ]),
      }),
    });
    const orders = ai.texts[0].split("Orders:\n")[1];
    expect(orders).not.toContain("כותרת");
    expect(orders.match(/ראשון lesson-\d/g)).toHaveLength(3);
  });

  it("always asks for both sides of a dispute", async () => {
    const places = await compose({});
    const prompts = places!.filter(({ slot }) => slot.kind === "argument");
    expect(prompts.length).toBeGreaterThan(0);
    for (const { question } of prompts) {
      expect("prompt" in question && question.prompt).toContain("לעמדה המנוגדת");
    }
    const complete = "הציגו את עמדתכם ונימוק לעמדה ההפוכה.";
    expect(withArgumentTask(complete)).toBe(complete);
  });

  it("asks again only for places that the exam cannot do without", async () => {
    // One of three is missing: two are enough. Later two of three are missing.
    const one = writer((order, request) => request === 1 && order === 1);
    expect(await compose({ ask: one.ask })).toHaveLength(14);
    expect(one.count()).toBe(4);
    const two = writer((order, request) => request === 1 && order <= 2);
    expect((await compose({ ask: two.ask }))!.length).toBeGreaterThanOrEqual(14);
    expect(two.count()).toBe(5);
  });

  it("gives up after three requests for the same part", async () => {
    const ai = writer(() => true);
    await expect(compose({ ask: ai.ask })).rejects.toThrow("מספיק שאלות");
    expect(ai.count()).toBe(3);
  });

  it("continues a stopped exam where it was", async () => {
    let draft: ExamDraft | null = null;
    const first = writer();
    const stopped = await compose({
      ask: first.ask,
      canStart: () => first.count() < 2,
      save: async (value) => void (draft = structuredClone(value)),
    });
    expect(stopped).toBeNull();
    const second = writer();
    expect(await compose({ ask: second.ask, draft: draft! })).toHaveLength(15);
    expect(second.count()).toBe(2);
  });

  it("does not use a question that copies an official exam", async () => {
    await expect(compose({ isCopied: () => true })).rejects.toThrow("מספיק שאלות");
  });
});

const parts = [
  { title: "א", instructions: "", points: 20, groups: [{ required: 2, points: 10 }] },
  { title: "ב", instructions: "", points: 5, groups: [{ required: 1, points: 5 }] },
];
const paper = (
  id: string,
  number: number,
  values: Partial<ExamPaperQuestion> = {},
): ExamPaperQuestion => ({
  id,
  number,
  part: 0,
  group: 0,
  type: "open",
  points: 10,
  topic: "שלטון החוק",
  prompt: "הציגו את שלטון החוק.",
  passage: null,
  options: [],
  answer: { text: "החוק חל על כולם", selected: null },
  correctIndex: null,
  criteria: [
    { text: "הצגה", points: 60 },
    { text: "הסבר", points: 40 },
  ],
  modelAnswer: "החוק חל על כולם באופן שווה.",
  factIds: [],
  ...values,
});
const closed = (id: string, selected: number | null) =>
  paper(id, 9, {
    part: 1,
    type: "multiple-choice",
    points: 5,
    correctIndex: 2,
    criteria: [],
    answer: { text: "", selected },
  });

function grader() {
  const texts: string[] = [];
  const ask = (async (request) => {
    texts.push(request.text);
    const count = request.text.split("<item ").length - 1;
    return request.schema.parse({
      answers: Array.from({ length: count }, (_, index) => ({
        answer: index + 1,
        criteria: [
          { criterion: 1, evidence: "החוק חל על כולם", met: "full", note: "" },
          { criterion: 2, evidence: "", met: "none", note: "חסר הסבר." },
        ],
        mistakes: [],
        irrelevant: [],
        accuracy: 4,
        understanding: 4,
        terminology: 4,
        relevance: 4,
        improvements: [],
        feedback: "טוב.",
      })),
    });
  }) as AskAi;
  return { ask, texts };
}
const grade = (questions: ExamPaperQuestion[], values = {}) =>
  gradeExam({
    parts,
    questions,
    draft: null,
    loadStatements: async () => [],
    save: async () => {},
    canStart: () => true,
    ask: grader().ask,
    ...values,
  });

describe("grading an exam", () => {
  it("computes points and the grade from the rubric and the key", async () => {
    const result = await grade([paper("a", 1), paper("b", 2), closed("c", 2)]);
    expect(result!.answers.map((answer) => answer.score)).toEqual([6, 6, 5]);
    // 17 of 25 points.
    expect(result!.grade).toBe(68);
    expect(result!.answers[0].feedback).toMatchObject({
      criteria: [
        { text: "הצגה", points: 6, met: "full" },
        { text: "הסבר", points: 4, met: "none", note: "חסר הסבר." },
      ],
      summary: "טוב.",
    });
  });

  it("does not need the AI for an empty exam", async () => {
    const empty = { answer: { text: "  ", selected: null } };
    const ai = grader();
    const result = await grade([paper("a", 1, empty), paper("b", 2, empty), closed("c", null)], {
      ask: ai.ask,
    });
    expect(result!.grade).toBe(0);
    expect(result!.answers.every((answer) => answer.counted)).toBe(true);
    expect(ai.texts).toEqual([]);
  });

  it("does not grade answers beyond the required number", async () => {
    const ai = grader();
    const result = await grade([paper("a", 1), paper("b", 2), paper("d", 3)], { ask: ai.ask });
    expect(result!.answers.map((answer) => answer.counted)).toEqual([true, true, false]);
    expect(result!.answers[2]).toMatchObject({ score: 0, feedback: null });
    expect(ai.texts[0].split("<item ")).toHaveLength(3);
  });

  it("does not ask again for answers that were already graded", async () => {
    let draft = null;
    await grade([paper("a", 1)], { save: async (value: never) => void (draft = value) });
    const ai = grader();
    await grade([paper("a", 1), paper("b", 2)], { draft, ask: ai.ask });
    expect(ai.texts[0].split("<item ")).toHaveLength(2);
  });
});

describe("the arithmetic", () => {
  it("counts the first answers, and fills up with unanswered questions", () => {
    const questions = [1, 2, 3].map((number) => ({
      id: String(number),
      number,
      part: 0,
      group: 0,
    }));
    const counted = (answered: string[]) => [
      ...countedQuestions([parts[0]], questions, (id) => answered.includes(id)),
    ];
    expect(counted(["1", "2", "3"])).toEqual(["1", "2"]);
    expect(counted(["3"])).toEqual(["3", "1"]);
    expect(counted([])).toEqual(["1", "2"]);
  });

  it("keeps points and grades inside their limits", () => {
    expect(toPoints(50, 7)).toBe(3.5);
    expect(toPoints(130, 7)).toBe(7);
    expect(finalGrade([], [])).toBe(0);
    expect(finalGrade([{ points: 100 }], [{ isCounted: false, score: 50 }])).toBe(0);
  });

  it("recommends the topics where most was lost, and not those that went well", () => {
    const lesson = (id: string) => ({ id, chapterId: "c", title: `שיעור ${id}` });
    const base = { topic: "נושא", points: 10, isCounted: true };
    const topics = reviewTopics([
      { ...base, lesson: lesson("a"), score: 7 },
      { ...base, lesson: lesson("b"), score: 2 },
      { ...base, lesson: lesson("c"), score: 9 },
      { ...base, lesson: lesson("d"), score: 0, isCounted: false },
      { ...base, lesson: null, score: 6 },
    ]);
    expect(topics.map((topic) => [topic.title, topic.lostPoints])).toEqual([
      ["שיעור b", 8],
      ["נושא", 4],
      ["שיעור a", 3],
    ]);
  });
});

describe("official exams among the documents", () => {
  it("recognises an exam and not a summary", () => {
    const exam =
      "מדינת ישראל\nסוג הבחינה: בגרות לבתי ספר על־יסודיים\nמספר השאלון: 034281\nמשך הבחינה: שעתיים וחצי";
    expect(looksLikeExam([exam])).toBe(true);
    expect(looksLikeExam(["סיכום לבחינת הבגרות באזרחות. שלטון החוק הוא עיקרון."])).toBe(false);
  });

  it("finds a copied passage and ignores standard instructions", () => {
    const official =
      "ציינו והציגו את העיקרון הדמוקרטי הבא לידי ביטוי בקטע. בעיר הצפונית החליטו התושבים לצאת להפגנה גדולה נגד סגירת הספרייה העירונית ביום שישי בבוקר";
    const isCopied = createCopyCheck([official]);
    expect(isCopied("ציינו והציגו את העיקרון הדמוקרטי הבא לידי ביטוי בקטע, והסבירו.")).toBe(false);
    expect(
      isCopied(
        "אתמול בעיר הצפונית החליטו התושבים לצאת להפגנה גדולה נגד סגירת הספרייה העירונית ביום שישי",
      ),
    ).toBe(true);
    expect(createCopyCheck([])(official)).toBe(false);
  });

  it("tells the writer about form only when there is something to tell", () => {
    expect(styleNotes([])).toBeUndefined();
    const style = {
      kind: "exam" as const,
      parts: [{ title: "פרק ראשון", points: 14, offered: 4, required: 2 }],
      instruction_phrases: ["ציינו והציגו", "ציינו והציגו"],
      question_forms: [],
      grading_notes: [],
    };
    expect(styleNotes([style])).toBe(
      "Instruction phrases:\n- ציינו והציגו\n\nParts:\n- פרק ראשון, 14 points, 2 of 4 questions",
    );
  });
});
