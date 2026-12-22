import { describe, expect, it } from "vitest";

import type { AskAi } from "@/server/ai/client";
import { answerQuestion } from "@/server/lessons/ask";
import { blocksOf } from "@/server/lessons/content";
import { planLessons, type PlanChapter } from "@/server/lessons/plan";
import {
  assembleLesson,
  sharesWords,
  writeLesson,
  type LessonDraft,
  type LessonSource,
} from "@/server/lessons/write";

const definition = "שלטון החוק הוא העיקרון שלפיו כל האזרחים והרשויות כפופים לחוק באופן שווה.";
const event = "פסק הדין בעניין כפר קאסם ניתן בשנת 1957 וקבע מהי פקודה בלתי חוקית בעליל.";

const source: LessonSource = {
  title: "עקרון שלטון החוק",
  chapterTitle: "הגבלת השלטון",
  concepts: [
    {
      name: "שלטון החוק",
      statements: [
        { text: definition, quotes: [definition], factIds: ["f1", "f2"] },
        { text: event, quotes: [event], factIds: ["f3"] },
      ],
      conflicts: [{ description: "שני קבצים מציינים שנה אחרת.", factIds: ["f3"] }],
      missing: ["לא מוסבר מהו שלטון החוק המהותי."],
    },
  ],
  related: [{ name: "הפרדת רשויות", lessonId: "rule-of-law-1" }],
};
const statements = source.concepts[0].statements;

const explanation = {
  intro: "השיעור מסביר מדוע החוק מחייב את כולם.",
  sections: [{ title: "הרעיון", paragraphs: [{ text: definition, sources: [1] }] }],
  definitions: [] as { term: string; text: string; sources: number[] }[],
  visual: null,
};
const aids = {
  simple: [],
  examples: [],
  connections: [],
  mistakes: [],
  distinctions: [],
  exam_questions: [],
  key_points: [],
  quiz: [],
  gaps: [],
};

describe("assembling a lesson", () => {
  it("adds what the explanation left out, in the words of the document", () => {
    const lesson = assembleLesson(source, statements, [explanation], aids);
    const last = lesson.sections.at(-1)!;
    expect(last.title).toBe("עוד מהחומר שלך");
    expect(last.blocks).toMatchObject([{ text: event, factIds: ["f3"] }]);
  });

  it("drops a paragraph with a number that its source does not have", () => {
    const wrong = "פסק הדין בעניין כפר קאסם ניתן בשנת 1967 וקבע מהי פקודה בלתי חוקית.";
    const lesson = assembleLesson(
      source,
      statements,
      [{ ...explanation, sections: [{ title: "א", paragraphs: [{ text: wrong, sources: [2] }] }] }],
      aids,
    );
    const texts = blocksOf(lesson).map((block) => block.text);
    expect(texts).not.toContain(wrong);
    expect(texts).toContain(event);
  });

  it("does not show a source that has nothing to do with the text", () => {
    const text = "גלידה וניל טעימה במיוחד בקיץ החם.";
    const lesson = assembleLesson(source, statements, [explanation], {
      ...aids,
      key_points: [
        { text, sources: [1] },
        { text: definition, sources: [1, 99] },
      ],
    });
    expect(lesson.keyPoints.map((block) => block.factIds)).toEqual([[], ["f1", "f2"]]);
  });

  it("accepts a definition only from the documents", () => {
    const lesson = assembleLesson(
      source,
      statements,
      [
        {
          ...explanation,
          definitions: [
            { term: "שלטון החוק", text: definition, sources: [1] },
            { term: "פלורליזם", text: "הכרה בקיומן של קבוצות שונות.", sources: [] },
          ],
        },
      ],
      aids,
    );
    expect(lesson.definitions.map((item) => item.term)).toEqual(["שלטון החוק"]);
  });

  it("lets an invented example have numbers, and marks it as written by AI", () => {
    const lesson = assembleLesson(source, statements, [explanation], {
      ...aids,
      examples: [
        { title: "קנס", text: "נהג קיבל קנס של 250 שקלים.", invented: true, sources: [1] },
      ],
      mistakes: [{ mistake: "טעות", correction: "החוק נחקק בשנת 1999.", sources: [] }],
    });
    expect(lesson.examples).toMatchObject([{ factIds: [] }]);
    expect(lesson.mistakes).toEqual([]);
  });

  it("drops questions without one clear answer", () => {
    const good = {
      question: "את מי מחייב החוק?",
      options: ["את כולם", "את האזרחים", "את הרשויות", "אף אחד"],
      correct_option: 1,
      explanation: definition,
      sources: [1],
    };
    const lesson = assembleLesson(source, statements, [explanation], {
      ...aids,
      quiz: [
        good,
        { ...good, correct_option: 5 },
        { ...good, options: ["את כולם", "את כולם.", "אחר", "אף אחד"] },
      ],
    });
    expect(lesson.quiz).toHaveLength(1);
    expect(lesson.quiz[0]).toMatchObject({ correctIndex: 0, factIds: ["f1", "f2"] });
  });

  it("links to other lessons and passes on gaps and conflicts", () => {
    const lesson = assembleLesson(source, statements, [explanation], {
      ...aids,
      connections: [
        { concept: "הפרדת רשויות", text: "גם היא מגבילה את השלטון.", sources: [] },
        { concept: "משהו אחר", text: "קשור גם הוא לנושא.", sources: [] },
      ],
      gaps: ["חסרה דוגמה."],
    });
    expect(lesson.connections.map((item) => item.lessonId)).toEqual(["rule-of-law-1", null]);
    expect(lesson.gaps).toEqual(["לא מוסבר מהו שלטון החוק המהותי.", "חסרה דוגמה."]);
    expect(lesson.conflicts).toMatchObject([{ factIds: ["f3"] }]);
  });

  it("keeps the ids of text that did not change, and never repeats an id", () => {
    const twice = { ...aids, key_points: [1, 2].map(() => ({ text: definition, sources: [1] })) };
    const first = blocksOf(assembleLesson(source, statements, [explanation], aids));
    const second = blocksOf(assembleLesson(source, statements, [explanation], twice));
    expect(second.map((block) => block.id)).toEqual(
      expect.arrayContaining(first.map((block) => block.id)),
    );
    expect(new Set(second.map((block) => block.id)).size).toBe(second.length);
  });
});

const answers = {
  lesson_explanation: explanation,
  lesson_study_aids: aids,
  lesson_review: { corrections: [] as { wrong: string; right: string }[] },
};

describe("writing a lesson", () => {
  const options = {
    source,
    sourceKey: "a",
    draft: null,
    save: async () => {},
    canStart: () => true,
  };

  it("asks once more for statements that the explanation skipped", async () => {
    const extra = ["א", "ב", "ג"].map((name) => ({
      text: `${name} הוא מושג שהתשובה הראשונה דילגה עליו.`,
      quotes: [],
      factIds: [name],
    }));
    const requests: string[] = [];
    const ask = (async (request) => {
      if (request.name === "lesson_explanation") requests.push(request.text);
      return answers[request.name as keyof typeof answers];
    }) as AskAi;
    const [concept] = source.concepts;
    await writeLesson({
      ...options,
      source: {
        ...source,
        concepts: [{ ...concept, statements: [...statements, ...extra] }],
      },
      ask,
    });
    expect(requests).toHaveLength(2);
    expect(requests[1].match(/^\d+\. /gm)).toEqual(["2. ", "3. ", "4. ", "5. "]);
  });

  it("does not accept Arabic letters inside Hebrew words", async () => {
    let accepts: boolean | null = null;
    const ask = (async (request) => {
      if (request.name === "lesson_explanation") {
        const wrong = { ...explanation, intro: "גם ללא ידيעתו של השר." };
        accepts = request.schema.safeParse(wrong).success;
        expect(request.schema.safeParse(explanation).success).toBe(true);
      }
      return answers[request.name as keyof typeof answers];
    }) as AskAi;
    await writeLesson({ ...options, ask });
    expect(accepts).toBe(false);
  });

  it("applies corrections, and checks the corrected text against the sources", async () => {
    const ask = (async (request) => {
      if (request.name === "lesson_review") {
        return {
          corrections: [
            { wrong: "החוק מחייב את כולם", right: "החוק מחייב את כל האזרחים" },
            { wrong: "העיקרון שלפיו", right: "העיקרון משנת 1999 שלפיו" },
          ],
        };
      }
      return answers[request.name as keyof typeof answers];
    }) as AskAi;
    const lesson = await writeLesson({ ...options, ask });
    expect(lesson!.intro!.text).toBe("השיעור מסביר מדוע החוק מחייב את כל האזרחים.");
    // The wrong year was dropped with its paragraph, and the original statement took its place.
    expect(blocksOf(lesson!).map((block) => block.text)).toContain(definition);
    expect(JSON.stringify(lesson)).not.toContain("1999");
  });

  it("continues from the saved part, and starts over when the material changed", async () => {
    const asked: string[] = [];
    const ask = (async (request) => {
      asked.push(request.name);
      return answers[request.name as keyof typeof answers];
    }) as AskAi;
    let saved: LessonDraft | null = null;
    const save = async (draft: LessonDraft) => {
      saved = draft;
    };
    let turns = 1;
    const options = { source, sourceKey: "a", save, ask };
    const stopped = await writeLesson({ ...options, draft: null, canStart: () => turns-- > 0 });
    expect(stopped).toBeNull();
    const lesson = await writeLesson({ ...options, draft: saved, canStart: () => true });
    expect(lesson).not.toBeNull();
    expect(asked).toEqual(["lesson_explanation", "lesson_study_aids", "lesson_review"]);

    asked.length = 0;
    await writeLesson({ ...options, sourceKey: "b", draft: saved, canStart: () => true });
    expect(asked).toEqual(["lesson_explanation", "lesson_study_aids", "lesson_review"]);
  });

  it("splits a long lesson and sends every statement once", async () => {
    const long: LessonSource = {
      ...source,
      concepts: ["א", "ב", "ג"].map((name) => ({
        name,
        statements: Array.from({ length: 60 }, (_, index) => ({
          text: `משפט ${name}${index} ${"מילה ".repeat(18)}`,
          quotes: [],
          factIds: [`${name}${index}`],
        })),
        conflicts: [],
        missing: [],
      })),
    };
    const sent: string[] = [];
    const everything = Array.from({ length: 180 }, (_, index) => index + 1);
    const ask = (async (request) => {
      if (request.name === "lesson_explanation") {
        sent.push(request.text);
        const paragraphs = [{ text: definition, sources: everything }];
        return { ...explanation, sections: [{ title: "א", paragraphs }] };
      }
      return answers[request.name as keyof typeof answers];
    }) as AskAi;
    await writeLesson({
      source: long,
      sourceKey: "a",
      draft: null,
      save: async () => {},
      canStart: () => true,
      ask,
    });
    expect(sent.length).toBeGreaterThan(1);
    expect(sent.join("\n").match(/^\d+\. /gm)).toHaveLength(180);
  });
});

describe("placing concepts in lessons", () => {
  const chapters: PlanChapter[] = [
    {
      id: "rule-of-law",
      title: "שלטון החוק",
      isOwn: false,
      lessons: [{ id: "rule-of-law-3", title: "עקרון שלטון החוק", isOwn: false, conceptCount: 0 }],
    },
  ];
  const concept = (id: string, chapterId: string | null = "rule-of-law") => ({
    id,
    name: id,
    chapterId,
    sample: "",
  });
  const answer = (placements: unknown[]) => (async () => ({ placements })) as unknown as AskAi;
  const none = { lesson: null, new_lesson_title: null, chapter: null, new_chapter_title: null };

  it("uses syllabus lessons, and creates a lesson or a chapter when none fits", async () => {
    const plan = await planLessons(
      chapters,
      [concept("a"), concept("b"), concept("c"), concept("d", null)],
      answer([
        { ...none, concept: 1, lesson: 1 },
        { ...none, concept: 2, new_lesson_title: "ציות לחוק", chapter: 1 },
        { ...none, concept: 3, new_lesson_title: "ציות  לחוק", chapter: 1 },
        { ...none, concept: 4, new_lesson_title: "האיחוד האירופי", new_chapter_title: "העולם" },
      ]),
    );
    expect(plan.concepts[0]).toEqual({ concept_id: "a", lesson_id: "rule-of-law-3" });
    expect(plan.lessons.map((lesson) => lesson.title)).toEqual(["ציות לחוק", "האיחוד האירופי"]);
    expect(plan.concepts[1].lesson_id).toBe(plan.concepts[2].lesson_id);
    expect(plan.chapters).toHaveLength(1);
    expect(plan.lessons[1].chapter_id).toBe(plan.chapters[0].id);
  });

  it("gives a place to concepts that the answer skipped or misplaced", async () => {
    const plan = await planLessons(
      chapters,
      [concept("a"), concept("b", null), concept("c")],
      answer([
        { ...none, concept: 1, lesson: 77 },
        { ...none, concept: 9, lesson: 1 },
      ]),
    );
    expect(plan.concepts.map((item) => item.concept_id).sort()).toEqual(["a", "b", "c"]);
    expect(plan.lessons.map((lesson) => lesson.title)).toEqual(["מושגים נוספים", "מושגים נוספים"]);
    expect(plan.lessons[0].chapter_id).toBe("rule-of-law");
  });
});

describe("answering a question", () => {
  const ask = (answer: unknown) => (async () => answer) as unknown as AskAi;
  const input = {
    source,
    paragraph: definition,
    paragraphFactIds: ["f1"],
    kind: "question" as const,
    question: "למה זה חשוב?",
  };

  it("names its sources only when the material holds the answer", async () => {
    const answer = "כל האזרחים והרשויות כפופים לחוק.";
    const found = await answerQuestion(input, ask({ answer, sources: [1], in_material: true }));
    expect(found.factIds).toEqual(["f1", "f2"]);
    const own = await answerQuestion(input, ask({ answer, sources: [1], in_material: false }));
    expect(own.factIds).toEqual([]);
  });

  it("does not show an answer with a number that is not in the material", async () => {
    const answer = { answer: "החוק נחקק בשנת 1984.", sources: [1], in_material: true };
    await expect(answerQuestion(input, ask(answer))).rejects.toThrow("מספר");
    // An example may be invented, so it has no source.
    await expect(answerQuestion({ ...input, kind: "example" }, ask(answer))).resolves.toMatchObject(
      { factIds: [] },
    );
  });
});

it("ignores Hebrew prefixes when it compares a text with its source", () => {
  expect(sharesWords("הכפיפות לחוק", "החוק מחייב")).toBe(true);
  expect(sharesWords("מזג האוויר נעים", "החוק מחייב")).toBe(false);
});
