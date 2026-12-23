export type DocumentLanguage = "he" | "ar" | "en" | "ru" | "mixed" | "unknown";

const scripts = {
  he: /\p{Script=Hebrew}/gu,
  ar: /\p{Script=Arabic}/gu,
  en: /\p{Script=Latin}/gu,
  ru: /\p{Script=Cyrillic}/gu,
} as const;

/**
 * Tells languages apart by alphabet, which is enough for the languages Israeli
 * students use. Latin script is reported as English.
 */
export function detectLanguage(text: string): DocumentLanguage {
  const counts = Object.entries(scripts).map(([language, pattern]) => ({
    language: language as keyof typeof scripts,
    count: text.match(pattern)?.length ?? 0,
  }));
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  if (total < 20) return "unknown";
  counts.sort((a, b) => b.count - a.count);
  return counts[0].count / total >= 0.7 ? counts[0].language : "mixed";
}
