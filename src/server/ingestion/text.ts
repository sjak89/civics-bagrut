const BIDI_CONTROLS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const NIKUD = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g;
const LETTER = /\p{L}/gu;

/** Removes invisible characters and tidies whitespace without touching the words. */
export function cleanText(text: string) {
  return text
    .normalize("NFKC")
    .replace(BIDI_CONTROLS, "")
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countLetters(text: string) {
  return text.match(LETTER)?.length ?? 0;
}

/** Lower-cased words only, for comparing wording regardless of punctuation. */
export function toWords(text: string) {
  return cleanText(text)
    .replace(NIKUD, "")
    .toLowerCase()
    .replace(/["'`״׳“”‘’]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

export function numbersIn(text: string) {
  return cleanText(text).match(/\d+(?:[.,]\d+)*/g) ?? [];
}

/**
 * How much of `quote` appears, in order, inside one stretch of `source`.
 * 1 means the words appear exactly; small OCR differences lower the score.
 * A quote that skips words with "..." is as good as the worst of its parts.
 */
export function quoteCoverage(quote: string, source: string): number {
  // `cleanText` also turns "…" into three dots.
  const parts = cleanText(quote)
    .split(/\.{3,}/)
    .filter((part) => toWords(part).length > 0);
  if (parts.length > 1) return Math.min(...parts.map((part) => quoteCoverage(part, source)));

  const needle = toWords(quote);
  const haystack = toWords(source);
  if (needle.length === 0 || haystack.length === 0) return 0;
  // The first word may lack a Hebrew prefix, such as "הכול" quoted from "שהכול".
  if (`${haystack.join(" ")} `.includes(`${needle.join(" ")} `)) return 1;

  const windowSize = Math.min(haystack.length, Math.ceil(needle.length * 1.25));
  const step = Math.max(1, Math.floor(needle.length / 4));
  let best = 0;
  for (let start = 0; start <= haystack.length - windowSize; start += step) {
    best = Math.max(
      best,
      commonSubsequence(needle, haystack, start, start + windowSize) / needle.length,
    );
  }
  // The stepping can skip the last window.
  const last = haystack.length - windowSize;
  return Math.max(best, commonSubsequence(needle, haystack, last, haystack.length) / needle.length);
}

function commonSubsequence(a: string[], b: string[], from: number, to: number) {
  let previous = new Array<number>(to - from + 1).fill(0);
  for (const word of a) {
    const current = [0];
    for (let j = from; j < to; j++) {
      const k = j - from + 1;
      current[k] = word === b[j] ? previous[k - 1] + 1 : Math.max(previous[k], current[k - 1]);
    }
    previous = current;
  }
  return previous[to - from];
}
