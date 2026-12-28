import { describe, expect, it } from "vitest";

import { answerSteps, asksAnotherQuestion } from "@/features/oral-exam/question-text";

describe("the steps of an answer", () => {
  it("have a title and a text", () => {
    expect(answerSteps("התשובה: חוק יסוד: כבוד האדם.\nבקטע: נפגע הכבוד.")).toEqual([
      { title: "התשובה", text: "חוק יסוד: כבוד האדם." },
      { title: "בקטע", text: "נפגע הכבוד." },
    ]);
  });

  it("are one paragraph in answers from before", () => {
    expect(answerSteps("זכות הקניין: מותר להחזיק ברכוש.")).toEqual([
      { title: null, text: "זכות הקניין: מותר להחזיק ברכוש." },
    ]);
  });
});

describe("an examiner that goes on alone", () => {
  const question = "הצג את המושגים קואליציה ואופוזיציה.";

  it("is noticed when the question is another one", () => {
    expect(asksAnotherQuestion("תודה, נמשיך. הציגו את תפקידי נשיא המדינה.", question)).toBe(true);
  });

  it("is not suspected of what belongs to the question", () => {
    for (const text of [
      "בסדר. הציגו את המושגים קואליציה ואופוזיציה.",
      "קחו את הזמן, אפשר גם לשמוע את השאלה שוב.",
      "תרצו להוסיף משהו לתשובה?",
      "אפשר לחזור על המילים האחרונות?",
      "",
    ]) {
      expect(asksAnotherQuestion(text, question), text).toBe(false);
    }
  });
});
