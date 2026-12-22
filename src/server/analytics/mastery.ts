import type { TopicInsight, TopicLevel } from "@/types/domain";

/** One graded answer, from the view `learning_results`. */
export interface Result {
  source: "practice" | "written" | "oral";
  itemId: string;
  at: string;
  chapterId: string | null;
  lessonId: string | null;
  topic: string;
  /** The type of a practice or exam question, or "oral". */
  format: string;
  score: number;
  knowledge: number | null;
  application: number | null;
}

/** An answer below this is wrong, and so is a topic whose last answers average below it. */
export const PASS = 70;
const STRONG = 85;
/** Only the last results count, so that a topic that was learned stops being weak. */
const WINDOW = 5;
/** One bad answer can be bad luck. It takes this many results, with this many wrong ones. */
const MIN_RESULTS = 3;
const MIN_WRONG = 2;
const MIN_ASPECT = 2;

/** "3 answers of a topic" has to mean the same topic in practice and in both exams. */
const topicKey = (result: Result) =>
  `${result.chapterId} ${result.topic
    .normalize("NFC")
    .replace(/[\u0591-\u05c7"'״׳]/g, "")
    .replace(/[\s־-]+/g, " ")
    .trim()}`;

export const mean = (values: number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
const rounded = (value: number | null) => (value === null ? null : Math.round(value));

const newestFirst = (a: Result, b: Result) => Date.parse(b.at) - Date.parse(a.at);

export function groupBy<T>(items: T[], keyOf: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

function levelOf(score: number, results: number, recentWrong: number): TopicLevel {
  if (results < MIN_RESULTS) return "unknown";
  if (score < PASS && recentWrong >= MIN_WRONG) return "weak";
  return score >= STRONG ? "strong" : "medium";
}

function aspect(results: Result[], name: "knowledge" | "application", min = MIN_ASPECT) {
  const values = results.flatMap((result) => result[name] ?? []).slice(0, WINDOW);
  return values.length < min ? null : rounded(mean(values));
}

/** Every topic with a result. Topics of chapters that no longer exist are left out. */
export function analyzeTopics(results: Result[], chapterTitles: Map<string, string>) {
  const known = results.filter((result) => result.chapterId && chapterTitles.has(result.chapterId));
  return [...groupBy(known, topicKey).values()].map((unsorted): TopicInsight => {
    const all = unsorted.sort(newestFirst);
    const recent = all.slice(0, WINDOW);
    const recentWrong = recent.filter((result) => result.score < PASS).length;
    // Compared before rounding, so that 69.6 is still below 70.
    const score = mean(recent.map((result) => result.score))!;
    return {
      topic: all[0].topic,
      chapterId: all[0].chapterId!,
      chapterTitle: chapterTitles.get(all[0].chapterId!)!,
      lessonId: all.find((result) => result.lessonId)?.lessonId ?? null,
      level: levelOf(score, all.length, recentWrong),
      score: Math.floor(score),
      recent: recent.length,
      recentWrong,
      answers: all.length,
      wrongAnswers: all.filter((result) => result.score < PASS).length,
      knowledge: aspect(all, "knowledge"),
      application: aspect(all, "application"),
      lastAnsweredAt: all[0].at,
    };
  });
}

/** The definitions are known, and using them on a case is not. */
export function hasApplicationGap({
  knowledge,
  application,
}: Pick<TopicInsight, "knowledge" | "application">) {
  return knowledge !== null && application !== null && knowledge >= 75 && application < 60;
}

/** The same two averages over all topics. They need more results than one topic does. */
export function overallAspects(results: Result[]) {
  const sorted = [...results].sort(newestFirst);
  const of = (name: "knowledge" | "application") => {
    const values = sorted.flatMap((result) => result[name] ?? []).slice(0, 12);
    return values.length < 5 ? null : rounded(mean(values));
  };
  return { knowledge: of("knowledge"), application: of("application") };
}

const TREND_WINDOW = 8;
const TREND_MIN = 5;
const TREND_CHANGE = 20;

export interface Trend {
  chapterId: string;
  before: number;
  after: number;
}

/** Chapters whose last 8 results differ clearly from the 8 before them. */
export function chapterTrends(results: Result[]) {
  const groups = groupBy(
    results.filter((result) => result.chapterId),
    (result) => result.chapterId!,
  );
  return [...groups].flatMap(([chapterId, unsorted]): Trend[] => {
    const scores = unsorted.sort(newestFirst).map((result) => result.score);
    const size = Math.min(TREND_WINDOW, Math.floor(scores.length / 2));
    if (size < TREND_MIN) return [];
    const after = Math.round(mean(scores.slice(0, size))!);
    const before = Math.round(mean(scores.slice(size, size * 2))!);
    return Math.abs(after - before) >= TREND_CHANGE ? [{ chapterId, before, after }] : [];
  });
}

const FORMAT_WINDOW = 10;

/**
 * Whether open questions need more practice than closed ones. The real exam has only open
 * questions, so hardly practising them counts too.
 */
export function openQuestionAdvice(results: Result[]) {
  const sorted = results.filter((result) => result.source !== "oral").sort(newestFirst);
  const open = sorted.filter((result) => result.format === "open");
  const closed = sorted.filter((result) => result.format !== "open");
  const average = (items: Result[]) =>
    Math.round(mean(items.slice(0, FORMAT_WINDOW).map((item) => item.score)) ?? 0);
  if (open.length < MIN_RESULTS) {
    return closed.length >= 12
      ? { type: "rare" as const, open: open.length, closed: closed.length }
      : null;
  }
  if (closed.length < MIN_RESULTS) return null;
  const scores = { open: average(open), closed: average(closed) };
  return scores.open < PASS && scores.closed - scores.open >= 10
    ? { type: "low" as const, ...scores }
    : null;
}
