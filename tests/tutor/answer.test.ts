import { describe, expect, it } from "vitest";

import { AnswerReader } from "@/server/tutor/answer";
import type { MaterialItem } from "@/server/tutor/search";

const items: MaterialItem[] = [
  {
    text: "שלטון החוק הוא העיקרון שלפיו כל האזרחים וכל רשויות השלטון כפופים לחוק.",
    quotes: ["כל האזרחים וכל רשויות השלטון כפופים לחוק באופן שווה"],
    factIds: ["a"],
  },
  { text: "הכנסת מונה 120 חברים שנבחרים בבחירות.", quotes: [], factIds: ["b"] },
];

/** Sends the text in small pieces, the way a model does. */
function read(text: string, conversation = "", size = 7, isExercise = true) {
  const reader = new AnswerReader(items, conversation, isExercise);
  const events = [];
  for (let i = 0; i < text.length; i += size) events.push(...reader.read(text.slice(i, i + size)));
  events.push(...reader.end());
  return { reader, events, parts: reader.parts };
}

describe("AnswerReader", () => {
  it("separates the parts and numbers the sources in the order they are used", () => {
    const { parts, reader } = read(
      "@כותרת עבודת הכנסת\n@חומר\nהכנסת מונה 120 חברים. [2] כל האזרחים כפופים לחוק באופן שווה [1].\n\n@תוספת\nאפשר לחשוב על זה כמו משחק עם כללים.",
    );
    expect(reader.title).toBe("עבודת הכנסת");
    expect(parts).toEqual([
      { kind: "source", text: "הכנסת מונה 120 חברים. [1] כל האזרחים כפופים לחוק באופן שווה [2]." },
      { kind: "extra", text: "אפשר לחשוב על זה כמו משחק עם כללים." },
    ]);
    expect(reader.cited.map((entry) => entry.item)).toEqual([items[1], items[0]]);
  });

  it("gives the same answer however the text is cut", () => {
    const text =
      "@חומר\nהכנסת מונה 120 חברים [2]. יש 3 דברים לזכור:\n1. כל האזרחים כפופים לחוק. [1]\n2. גם רשויות השלטון כפופות לחוק. [1]\n@שאלה\nמה דעתך?";
    const whole = read(text, "", 1000).parts;
    for (const size of [1, 2, 3, 5, 11]) expect(read(text, "", size).parts).toEqual(whole);
    expect(whole).toHaveLength(2);
  });

  it("streams what it saves", () => {
    const { events, parts } = read("@חומר\nהכנסת מונה 120 חברים [2]. כך זה.\n@שיחה\nקדימה!");
    const streamed: string[] = [];
    for (const event of events) {
      if (event.type === "part") streamed.push("");
      if (event.type === "text") streamed[streamed.length - 1] += event.text;
    }
    expect(streamed.map((text) => text.trim())).toEqual(parts.map((part) => part.text));
  });

  it("leaves out sentences with numbers and pages that are not in the material", () => {
    const { parts, reader } = read(
      "@חומר\nהכנסת מונה 120 חברים [2]. היא הוקמה ב־1949 [2]. זה מופיע בעמוד 3 [2]. כל האזרחים כפופים לחוק [1].",
    );
    expect(parts[0].text).toBe("הכנסת מונה 120 חברים [1]. כל האזרחים כפופים לחוק [2].");
    expect(reader.dropped).toBe(2);
  });

  it("drops references that do not exist or do not fit", () => {
    const { parts, reader } = read(
      "@חומר\nפלורליזם מתאר חברה שיש בה קבוצות שונות ומגוונות מאוד [2]. וזה חשוב לכולם [9].",
    );
    expect(reader.cited).toEqual([]);
    // Without a source it is not shown as coming from the documents.
    expect(parts[0].kind).toBe("extra");
    expect(parts[0].text).not.toContain("[");
  });

  it("keeps quotation marks only around words of the material", () => {
    const { parts } = read(
      "@חומר\nבחומר כתוב: ״כל האזרחים וכל רשויות השלטון כפופים לחוק״ [1]. השופט אמר: ״אין שלטון בלי חוק ובלי סדר ציבורי״ [1].",
    );
    expect(parts[0].text).toContain("״כל האזרחים וכל רשויות השלטון כפופים לחוק״");
    expect(parts[0].text).not.toContain("״אין שלטון");
  });

  it("shows nothing after a question, so the answer is not given away", () => {
    const { parts } = read("@שאלה\nאיזה עיקרון מתואר כאן?\n@תוספת\nהתשובה היא שלטון החוק.");
    expect(parts).toEqual([{ kind: "question", text: "איזה עיקרון מתואר כאן?" }]);
  });

  it("takes a title that came without its mark, and keeps a real remark", () => {
    const { reader, parts } = read("@שיחה\nשלטון החוק בדמוקרטיה\n@תוספת\nזה הסבר.");
    expect(reader.title).toBe("שלטון החוק בדמוקרטיה");
    expect(parts).toEqual([{ kind: "extra", text: "זה הסבר." }]);
    expect(read("@שיחה\nאפשר לשאול על כל נושא.").parts).toHaveLength(1);
  });

  it("may say that a page the student asked for was not found", () => {
    const { parts } = read("@חסר\nלא מצאתי את עמוד 200.", "מה כתוב בעמוד 200?");
    expect(parts[0].text).toContain("200");
  });

  it("keeps the source of a question without showing it", () => {
    const { reader, parts } = read("@שאלה\nכמה חברים נבחרים לכנסת בבחירות [2]?");
    expect(parts[0].text).toBe("כמה חברים נבחרים לכנסת בבחירות?");
    expect(reader.cited).toHaveLength(1);
  });

  it("leaves out a question that nobody asked for, except after a hint", () => {
    const answer = "@חומר\nהכנסת מונה 120 חברים [2].\n@שאלה\nמה עוד?\n@תוספת\nוגם זה.";
    expect(read(answer, "", 7, false).parts.map((part) => part.kind)).toEqual(["source"]);
    expect(read("@רמז\nחשבו על החוק.\n@שאלה\nומה עכשיו?", "", 7, false).parts).toHaveLength(2);
  });

  it("drops Hebrew words with foreign letters even when the material has such a letter", () => {
    const { parts } = read("@שיחה\nזה נוגע לל\u0628בת העניין. קדימה!", "מילה \u0628 זרה");
    expect(parts[0].text).toBe("קדימה!");
  });

  it("accepts numbers that the student wrote, and drops words with foreign letters", () => {
    expect(read("@שיחה\nנכון, 61 זה רוב.", "צריך 61 חברים?").parts[0].text).toContain("61");
    expect(read("@שיחה\nזה نכון מאוד. קדימה!").parts[0].text).toBe("קדימה!");
  });

  it("keeps a table whole, and treats a long remark as the tutor's own explanation", () => {
    const table = "| היבט | א | ב |\n|---|---|---|\n| מהות | חוק | רוב |";
    expect(read(`@תוספת\n${table}`).parts[0].text).toBe(table);
    expect(read(`@שיחה\n${"זה הסבר ארוך עם הרבה מילים. ".repeat(12)}`).parts[0].kind).toBe("extra");
  });

  it("leaves out half a sentence when the answer was stopped", () => {
    const reader = new AnswerReader(items, "");
    reader.read("@חומר\nהכנסת מונה 120 חברים [2]. ועוד משהו שלא");
    reader.end({ stopped: true });
    expect(reader.parts[0].text).toBe("הכנסת מונה 120 חברים [1].");
  });
});
