import { describe, expect, it } from "vitest";

import { toBlocks } from "@/features/tutor/rich-text";
import { buildPrompt, openQuestion, wholeSentences } from "@/server/tutor/prompt";
import { asksForExercise, whatToSearch, type StoredMessage } from "@/server/tutor/reply";
import { searchWords } from "@/server/tutor/search";
import { closestLines } from "@/server/tutor/sources";
import type { TutorPartKind } from "@/types/domain";

const student = (text: string): StoredMessage => ({
  role: "student",
  text,
  parts: [],
  sources: [],
});
const tutor = (...parts: [TutorPartKind, string][]): StoredMessage => ({
  role: "tutor",
  text: parts.map(([, text]) => text).join("\n"),
  parts: parts.map(([kind, text]) => ({ kind, text })),
  sources: [{ number: 1, factIds: ["fact"] }],
});

describe("what is searched", () => {
  const history = [student("מהו עקרון הפרדת הרשויות?"), tutor(["source", "הסבר [1]"])];

  it("searches a new question by itself", () => {
    const search = whatToSearch(history, "מה זה פלורליזם וסובלנות?", null);
    expect(search).toMatchObject({ question: "מה זה פלורליזם וסובלנות?", isFollowUp: false });
    expect(search.carried.factIds).toEqual([]);
  });

  it("adds the topic and its sources to a follow-up", () => {
    for (const [message, action] of [
      ["ולמה זה חשוב?", null],
      ["תן לי דוגמה.", "example"],
    ] as const) {
      const search = whatToSearch(history, message, action);
      expect(search.question).toContain("הפרדת הרשויות");
      expect(search.carried.factIds).toEqual(["fact"]);
    }
  });

  it("searches an attempt together with the question it answers", () => {
    const quiz = [student("תבחן אותי."), tutor(["question", "איזו רשות מחוקקת חוקים?"])];
    const search = whatToSearch(quiz, "אני חושבת שזו הכנסת", null);
    expect(search.question).toContain("רשות מחוקקת");
    expect(search.question).toContain("הכנסת");
  });

  it("chooses the topic itself for a quiz without one", () => {
    expect(whatToSearch([], "תבחן אותי.", "quiz").question).toBeNull();
  });

  it("removes prefixes and common words", () => {
    expect(searchWords("מה ההבדל בין פלורליזם לסובלנות?")).toEqual(["פלורליזם", "סובלנות"]);
  });
});

describe("messages that point back", () => {
  const talk = [student("מה ההבדל בין הכרעת הרוב לעריצות הרוב?"), tutor(["source", "הסבר"])];

  it("keeps the topic for a comparison, a pronoun or a request about the form", () => {
    for (const message of ["השווה ביניהם בטבלה", "מה החסרונות של העיקרון הזה?", "תסכם בנקודות"]) {
      const search = whatToSearch(talk, message, null);
      expect(search.isFollowUp).toBe(true);
      expect(search.question).toContain("עריצות הרוב");
    }
  });

  it("does not hold on to the topic when a new one is asked", () => {
    expect(whatToSearch(talk, "מה התפקיד של מבקר המדינה?", null).isFollowUp).toBe(false);
  });
});

describe("asksForExercise", () => {
  it("recognises a request to be tested, and not a question about tests", () => {
    for (const message of ["תבחן אותי על שלטון החוק", "אפשר לתרגל?", "תני לי שאלה"]) {
      expect(asksForExercise(message, null)).toBe(true);
    }
    for (const message of ["מה חשוב לבגרות?", "מהי בחינת חוקתיות?", "מה זה בחירות?"]) {
      expect(asksForExercise(message, null)).toBe(false);
    }
  });
});

describe("hints", () => {
  const asked = [student("תבחן אותי."), tutor(["question", "איזה עיקרון?"])];
  const hinted = [...asked, student("לא יודע"), tutor(["hint", "רמז"], ["question", "ועכשיו?"])];
  const base = {
    material: { concepts: [], passages: [] },
    action: null,
    isFirst: false,
    isExercise: true,
  };

  it("counts hints for the open question, and forgets it after the answer", () => {
    expect(openQuestion(asked)).toEqual({ question: "איזה עיקרון?", hints: 0 });
    expect(openQuestion(hinted)).toEqual({ question: "איזה עיקרון?", hints: 1 });
    expect(openQuestion([...hinted, student("א"), tutor(["talk", "נכון"])])).toBeNull();
  });

  it("asks for a title, except for a quiz, where it would name the answer", () => {
    const first = { ...base, history: [], message: "תבחן אותי.", isFirst: true };
    expect(buildPrompt(first)).not.toContain("@כותרת");
    expect(buildPrompt({ ...first, isExercise: false })).toContain("@כותרת");
  });

  it("asks for a hint first, and for the answer after two hints", () => {
    const first = buildPrompt({ ...base, history: asked, message: "לא יודע" });
    expect(first).toContain("must not appear");
    const twice = [...hinted, student("עדיין לא"), tutor(["hint", "עוד רמז"])];
    expect(buildPrompt({ ...base, history: twice, message: "לא" })).toContain("full answer");
  });
});

describe("showing an answer", () => {
  it("recognises lists and tables, with sources after the last cell", () => {
    expect(toBlocks("פתיחה\n- אחד\n- שניים\n\n| א | ב |\n|---|---|\n| 1 | 2 | [3]")).toEqual([
      { type: "text", lines: ["פתיחה"] },
      { type: "list", ordered: false, items: ["אחד", "שניים"] },
      {
        type: "table",
        rows: [
          ["א", "ב"],
          ["1", "2 [3]"],
        ],
      },
    ]);
  });

  it("quotes the line of the passage that fits the answer", () => {
    const passage = "# כותרת ארוכה של העמוד\nהכנסת היא הרשות המחוקקת.\nהממשלה היא הרשות המבצעת.";
    expect(closestLines(passage, "הרשות המבצעת היא הממשלה")).toBe("הממשלה היא הרשות המבצעת.");
  });
});

describe("a piece of a long page", () => {
  const sentence = "המדינה מגינה על זכויות האזרחים. ";

  it("ends with a whole sentence", () => {
    const piece = sentence.repeat(60).slice(0, 1400);
    expect(piece.endsWith(".")).toBe(false);
    expect(wholeSentences(piece)).toMatch(/האזרחים\.$/);
    expect(piece.length - wholeSentences(piece).length).toBeLessThan(sentence.length);
  });
  it("stays as it is when it is the end of the page", () => {
    expect(wholeSentences("כותרת בלי נקודה")).toBe("כותרת בלי נקודה");
  });
});
