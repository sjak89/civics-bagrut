import "server-only";

import type { z } from "zod";

import { numbersIn } from "@/server/ingestion/text";
import { FOREIGN_LETTER, type LessonStatement } from "@/server/lessons/write";

const wordsOf = (text: string) => text.match(/[\p{L}\p{M}]+/gu) ?? [];

/**
 * Refuses an answer in which the AI wrote foreign letters inside Hebrew text, which the lighter
 * models do. A foreign word that the material itself has is fine.
 */
export function onlyKnownLetters<T>(schema: z.ZodType<T>, material: string) {
  const known = new Set(wordsOf(material).filter((word) => FOREIGN_LETTER.test(word)));
  return schema.refine(
    (answer) =>
      wordsOf(JSON.stringify(answer)).every(
        (word) => !FOREIGN_LETTER.test(word) || known.has(word),
      ),
    { error: "The answer has letters that are not Hebrew." },
  );
}

export const wordingOf = (statements: LessonStatement[]) =>
  statements.map((item) => `${item.text} ${item.quotes.join(" ")}`).join(" ");

/** Single digits count things, as in "2 תנאים". Bigger numbers are facts and need a source. */
export function numbersAreKnown(text: string, known: string) {
  const numbers = new Set(numbersIn(known));
  return numbersIn(text).every((number) => numbers.has(number) || /^\d$/.test(number));
}

/** Keeps text of a student or a document from closing the tag that it stands in. */
export const asContent = (text: string) => text.replace(/</g, "‹").replace(/>/g, "›");
