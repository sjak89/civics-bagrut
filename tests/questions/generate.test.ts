import { describe, expect, it } from "vitest";

import type { AskAi } from "@/server/ai/client";
import { generateQuestions } from "@/server/questions/generate";
import type { QuestionSource, QuestionSpec } from "@/server/questions/types";

const concept = (id: string, name: string, text: string) => ({
  id,
  name,
  chapterId: "democracy",
  lessonId: "democracy-3",
  lessonTitle: "פלורליזם וסובלנות",
  isDefined: true,
  statements: [{ text, quotes: [text], factIds: [`fact-${id}`] }],
});
const source: QuestionSource = {
  concepts: [
    concept("a", "פלורליזם", "פלורליזם הוא הכרה בקיומן של קבוצות שונות בחברה ובזכותן להתארגן."),
    concept("b", "סובלנות", "סובלנות היא נכונות לכבד דעות של אחרים גם כשאינן מקובלות עלינו."),
    concept("c", "הכרעת הרוב", "הכרעת הרוב היא קבלת החלטות לפי דעת רוב המשתתפים בהצבעה."),
  ],
};

async function generate(specs: QuestionSpec[], raw: object, avoid?: string[]) {
  let text = "";
  const ask = (async (request) => {
    text = request.text;
    return request.schema.parse(raw);
  }) as AskAi;
  return { questions: await generateQuestions({ source, specs, avoid }, ask), text };
}

const choice = {
  number: 1,
  passage: null,
  question: "מהו פלורליזם?",
  options: ["הכרה בקיומן של קבוצות שונות", "שלטון של אדם אחד", "ביטול הבחירות", "איסור על מפלגות"],
  correct_option: 1,
  explanation: "פלורליזם הוא הכרה בקיומן של קבוצות שונות בחברה.",
  sources: [1],
};
const MC: QuestionSpec = { type: "multiple-choice", difficulty: 1 };

describe("generateQuestions", () => {
  it("keeps the right option right after shuffling, with its source", async () => {
    for (let round = 0; round < 10; round++) {
      const { questions } = await generate([MC], { multiple_choice: [choice] });
      const [question] = questions;
      if (question.type !== "multiple-choice") throw new Error("wrong type");
      expect(question.options[question.correctIndex]).toBe(choice.options[0]);
      expect(question).toMatchObject({
        spec: 0,
        topic: "פלורליזם",
        conceptId: "a",
        factIds: ["fact-a"],
      });
    }
  });

  it.each([
    ["without a source", { sources: [] }],
    ["with a source about something else", { sources: [3] }],
    ["with a number from nowhere", { explanation: `${choice.explanation} מאז 1948.` }],
    ["with the same option twice", { options: [...choice.options.slice(0, 3), choice.options[0]] }],
    [
      "with an option about the other options",
      { options: [...choice.options.slice(0, 3), "כל התשובות נכונות"] },
    ],
    [
      "with an option that points at a letter",
      { options: [...choice.options.slice(0, 3), "תשובה א׳ ועוד"] },
    ],
    ["without a correct option", { correct_option: 5 }],
    ["about a passage that is missing", { question: "איזה עיקרון מתואר בקטע?" }],
  ])("leaves out a question %s", async (_, change) => {
    const { questions } = await generate([MC], { multiple_choice: [{ ...choice, ...change }] });
    expect(questions).toEqual([]);
  });

  it("explains with the student's document when the AI counts the shuffled options", async () => {
    for (const place of ["תשובה א׳ נכונה", "היא מופיעה באפשרות הראשונה"]) {
      const explanation = `${choice.explanation} ${place}.`;
      const { questions } = await generate([MC], { multiple_choice: [{ ...choice, explanation }] });
      expect(questions[0]).toMatchObject({ explanation: source.concepts[0].statements[0].text });
    }
  });

  it("leaves out a question whose case may not be shown", async () => {
    const raw = { multiple_choice: [{ ...choice, passage: "דנה ויוסי התווכחו על הבחירות." }] };
    expect((await generate([{ ...MC, withPassage: false }], raw)).questions).toEqual([]);
    expect((await generate([MC], raw)).questions).toMatchObject([
      { passage: raw.multiple_choice[0].passage },
    ]);
  });

  it("does not send the student to material that is not on the screen", async () => {
    const question = "ציינו מהו פלורליזם על פי חומר העזר.";
    const { questions } = await generate([MC], { multiple_choice: [{ ...choice, question }] });
    expect(questions[0].prompt).toBe("ציינו מהו פלורליזם.");
  });

  it("leaves out questions that the student has, and fills an order once", async () => {
    const twice = { multiple_choice: [choice, { ...choice, question: "מה משמעות הפלורליזם?" }] };
    expect((await generate([MC], twice)).questions).toHaveLength(1);
    const { questions, text } = await generate([MC], { multiple_choice: [choice] }, [
      "מהו פלורליזם",
    ]);
    expect(questions).toEqual([]);
    expect(text).toContain("- מהו פלורליזם");
  });

  const open = {
    number: 1,
    passage: "ביישוב גלעד הצביעו 340 תושבים על הקמת מועדון לכל הקבוצות.",
    question: "ציינו והציגו את העיקרון שבא לידי ביטוי בקטע, והסבירו כיצד.",
    criteria: [
      {
        text: "ציון העיקרון",
        kind: "knowledge",
        points: 30,
        in_model_answer: "פלורליזם הוא הכרה בקיומן של קבוצות שונות.",
      },
      {
        text: "הצגת העיקרון",
        kind: "knowledge",
        points: 30,
        in_model_answer: "פלורליזם הוא הכרה בקיומן של קבוצות שונות.",
      },
      {
        text: "הסבר הקשר לקטע",
        kind: "application",
        points: 39,
        in_model_answer: "340 התושבים הצביעו על מועדון לכולן.",
      },
    ],
    model_answer: "פלורליזם הוא הכרה בקיומן של קבוצות שונות. 340 התושבים הצביעו על מועדון לכולן.",
    sources: [1],
  };

  it("scales the points of an open question, and allows numbers of its own passage", async () => {
    const { questions } = await generate([{ type: "open", difficulty: 3, points: 20 }], {
      open: [open],
    });
    const [question] = questions;
    if (question.type !== "open") throw new Error("wrong type");
    expect(question.criteria.map((item) => item.points)).toEqual([6, 6, 8]);
    expect(question.passage).toContain("340");
  });

  it("completes a model answer that would not get all of the points", async () => {
    const spec: QuestionSpec = { type: "open", difficulty: 3 };
    const withPart = (part: string) => ({
      open: [
        {
          ...open,
          criteria: [...open.criteria.slice(0, 2), { ...open.criteria[2], in_model_answer: part }],
        },
      ],
    });
    const part = "המועדון המשותף מאפשר לכל קבוצה לשמור על תרבותה.";
    expect((await generate([spec], withPart(part))).questions[0]).toMatchObject({
      modelAnswer: `${open.model_answer} ${part}`,
    });
    expect((await generate([spec], withPart(""))).questions).toEqual([]);
  });

  it("accepts a long answer about the case when the part on the concept has a source", async () => {
    const spec: QuestionSpec = { type: "open", difficulty: 3 };
    const long =
      "תושבי היישוב גלעד התאספו בשעות הערב באולם הספורט, שמעו נציגים מכל שכונה, התווכחו ארוכות על תקציב הבנייה ולבסוף בחרו להקים מועדון משותף שייפתח בכל ימות השבוע עבור צעירים, מבוגרים, עולים חדשים וותיקים, וכך אפשרו לכולם לשמור על מנהגיהם.";
    const [name, present, link] = open.criteria;
    const answer = (changes: object) => ({
      open: [
        {
          ...open,
          model_answer: `${open.criteria[0].in_model_answer} ${long}`,
          criteria: [name, present, { ...link, in_model_answer: long }],
          ...changes,
        },
      ],
    });
    expect((await generate([spec], answer({}))).questions).toHaveLength(1);
    expect((await generate([spec], answer({ sources: [3] }))).questions).toEqual([]);
    // Naming the concept is not enough.
    const named = { ...name, in_model_answer: "העיקרון הוא פלורליזם." };
    const onlyNamed = {
      model_answer: `${named.in_model_answer} ${long}`,
      criteria: [named, { ...link, in_model_answer: long }],
    };
    expect((await generate([spec], answer(onlyNamed))).questions).toEqual([]);
  });

  it("uses the fixed parts of a rubric, and refuses one with other parts", async () => {
    const criteria = [
      { role: "identify", points: 3 },
      { role: "present", points: 3 },
      { role: "explain", points: 4, kind: "application" as const },
    ];
    const spec: QuestionSpec = { type: "open", difficulty: 3, criteria, withPassage: true };
    const { questions } = await generate([spec], { open: [open] });
    expect(questions[0]).toMatchObject({
      criteria: [{ points: 3 }, { points: 3 }, { points: 4, kind: "application" }],
    });
    const short = { ...open, criteria: open.criteria.slice(1) };
    expect((await generate([spec], { open: [short] })).questions).toEqual([]);
  });

  it("gives questions with the same key the same passage", async () => {
    const spec: QuestionSpec = { type: "open", difficulty: 3, passageKey: "p" };
    const { questions } = await generate([spec, spec, spec], {
      open: [
        open,
        { ...open, number: 2, passage: null, question: "הסבירו מדוע ההצבעה בקטע חשובה." },
        { ...open, number: 3, passage: "קטע אחר לגמרי.", question: "מה קרה בקטע?" },
      ],
    });
    expect(questions.map((question) => question.spec)).toEqual([0, 1]);
    expect(questions[1]).toMatchObject({ passage: open.passage });
  });

  const blank = {
    number: 1,
    sentence: "______ היא נכונות לכבד דעות של אחרים.",
    answer: "סובלנות",
    other_answers: ["הסובלנות", "סובלנות"],
    explanation: "כך מוגדרת סובלנות.",
    sources: [2],
  };

  it("checks the missing word against the material", async () => {
    const spec: QuestionSpec = { type: "fill-blank", difficulty: 1 };
    const { questions } = await generate([spec], { fill_blank: [blank] });
    expect(questions[0]).toMatchObject({
      prompt: "____ היא נכונות לכבד דעות של אחרים.",
      answers: ["סובלנות", "הסובלנות"],
    });
    for (const change of [
      { answer: "אדיבות", other_answers: [] },
      { sentence: "סובלנות היא נכונות לכבד דעות." },
      { sentence: "____ היא סובלנות כלפי דעות של אחרים." },
    ]) {
      const { questions } = await generate([spec], { fill_blank: [{ ...blank, ...change }] });
      expect(questions).toEqual([]);
    }
  });

  it("leaves out pairs that give themselves away", async () => {
    const pairs = [
      { term: "פלורליזם", definition: "הכרה בקיומן של קבוצות שונות בחברה", sources: [1] },
      { term: "סובלנות", definition: "נכונות לכבד דעות של אחרים", sources: [2] },
      { term: "הכרעת הרוב", definition: "קבלת החלטות לפי דעת רוב המשתתפים", sources: [3] },
      { term: "הצבעה", definition: "השתתפות בהצבעה של רוב המשתתפים", sources: [3] },
    ];
    const spec: QuestionSpec = { type: "matching", difficulty: 2 };
    const { questions } = await generate([spec], { matching: [{ number: 1, pairs }] });
    expect(questions[0]).toMatchObject({
      topic: "פלורליזם וסובלנות",
      factIds: ["fact-a", "fact-b", "fact-c"],
    });
    expect(questions[0].type === "matching" && questions[0].pairs).toHaveLength(3);
    const few = await generate([spec], { matching: [{ number: 1, pairs: pairs.slice(1) }] });
    expect(few.questions).toEqual([]);
  });

  it("refuses foreign letters that the material does not have", async () => {
    const arabic = { ...choice, explanation: "פלורליזم הוא הכרה בקבוצות שונות." };
    await expect(generate([MC], { multiple_choice: [arabic] })).rejects.toThrow("not Hebrew");
  });
});
