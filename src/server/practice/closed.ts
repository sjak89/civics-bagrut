import { createHash } from "node:crypto";

import { conceptKey } from "@/server/ai/merge";

export interface Pair {
  term: string;
  definition: string;
}

/**
 * The order in which the definitions of a matching question are shown, as places in `pairs`.
 * It depends only on their words, so it stays the same and says nothing about the answer.
 */
export function definitionOrder(pairs: Pair[]) {
  const hash = (text: string) => createHash("sha256").update(text).digest("hex");
  return pairs
    .map((pair, index) => ({ index, key: hash(pair.definition) }))
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ index }) => index);
}

/** For each term, the place of its definition in the list that is shown. */
export function correctMatches(pairs: Pair[]) {
  const order = definitionOrder(pairs);
  return pairs.map((_, index) => order.indexOf(index));
}

export function gradeMatches(pairs: Pair[], matches: number[]) {
  const correct = correctMatches(pairs);
  const right = correct.filter((place, index) => matches[index] === place).length;
  return { score: Math.round((100 * right) / pairs.length), isCorrect: right === pairs.length };
}

/** "הסובלנות" and "סובלנות" are the same term. */
const withoutArticle = (key: string) =>
  key
    .split(" ")
    .map((word) => (word.length > 3 ? word.replace(/^ה/, "") : word))
    .join(" ");

/**
 * Compares the missing words with every correct way to write them. Spelling mistakes of a
 * letter or two are accepted in longer terms, and reported.
 */
export function gradeBlank(answers: string[], text: string) {
  const given = withoutArticle(conceptKey(text));
  const known = answers.map((answer) => withoutArticle(conceptKey(answer)));
  if (known.includes(given)) return { isCorrect: true, isTypo: false };
  const isTypo = known.some((answer) => {
    const allowed = answer.length >= 10 ? 2 : answer.length >= 5 ? 1 : 0;
    return allowed > 0 && editDistance(given, answer) <= allowed;
  });
  return { isCorrect: isTypo, isTypo };
}

function editDistance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}
