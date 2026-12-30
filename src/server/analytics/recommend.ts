import { routes } from "@/config/navigation";
import { countLabel, endSentence } from "@/lib/format";
import type {
  PracticeRoundInput,
  Recommendation,
  RecurringGap,
  RubricDimension,
  StudyAction,
  TopicInsight,
} from "@/types/domain";

import {
  chapterTrends,
  hasApplicationGap,
  openQuestionAdvice,
  overallAspects,
  type Result,
} from "./mastery";

export interface LessonFact {
  id: string;
  chapterId: string;
  title: string;
  minutes: number;
  isCompleted: boolean;
  /** The student's files have something to teach in it. */
  hasMaterial: boolean;
  checkScore: number | null;
}

export type ExamAdvice = { type: "oral" | "written"; reason: string } | null;

export interface Evidence {
  results: Result[];
  topics: TopicInsight[];
  chapterTitles: Map<string, string>;
  lessons: LessonFact[];
  /** Practice questions that are still wrong, and those of them that went wrong repeatedly. */
  mistakes: { open: number; repeated: number };
  cardsDue: number;
  gaps: RecurringGap[];
  exam: ExamAdvice;
}

const MAX_WEAK = 3;
const MAX_PROGRESS = 2;
const LOW_CHECK = 60;
const MANY_MISTAKES = 5;
const MANY_CARDS = 5;

export const round = (input: Partial<PracticeRoundInput>): StudyAction => ({
  type: "round",
  input: { mode: "mixed", focus: "all", difficulty: null, count: 5, ...input },
});
const link = (href: string): StudyAction => ({ type: "link", href });

export const weakestFirst = (a: TopicInsight, b: TopicInsight) =>
  a.score - b.score || b.recentWrong - a.recentWrong || a.topic.localeCompare(b.topic, "he");

const rubricAdvice: Record<RubricDimension, string> = {
  accuracy: "בתשובות הפתוחות כדאי לדייק יותר בעובדות.",
  understanding: "בתשובות הפתוחות כדאי להסביר למה, ולא רק לציין מה.",
  terminology: "בתשובות הפתוחות כדאי להשתמש יותר במושגים מהחומר.",
  relevance: "בתשובות הפתוחות כדאי להיצמד למה שנשאל.",
  knowledge: "בתשובות הפתוחות כדאי להציג את המושג במלואו.",
  application: "בתשובות הפתוחות כדאי לקשר את המושג למקרה שבשאלה.",
  completeness: "בתשובות הפתוחות כדאי לענות על כל חלקי השאלה.",
};

/** The practice that fits a topic: cases when only the application is weak. */
export const topicRound = (topic: TopicInsight): StudyAction =>
  round({
    chapterId: topic.chapterId,
    topic: topic.topic,
    ...(hasApplicationGap(topic) ? { mode: "open", difficulty: 3, count: 3 } : {}),
  });

export const topicReason = ({ score, recent, recentWrong }: TopicInsight) =>
  `ממוצע ${score} ב־${recent} התשובות האחרונות. ב־${recentWrong} מהן הציון היה נמוך מ־70.`;

const applicationReason = (aspects: { knowledge: number | null; application: number | null }) =>
  `ציון ממוצע של ${aspects.knowledge} בהצגת המושג, ו־${aspects.application} ביישום שלו על מקרה.`;

/**
 * What to do next, the most useful first. Every recommendation follows from results that are
 * saved, and says which. Without results there are none.
 */
export function recommend(evidence: Evidence): Recommendation[] {
  const { results, topics, chapterTitles, lessons, mistakes, gaps, exam } = evidence;
  const items: Recommendation[] = [];
  const add = (item: Recommendation) => items.push(item);

  const weak = topics.filter((topic) => topic.level === "weak").sort(weakestFirst);
  for (const topic of weak.slice(0, MAX_WEAK)) {
    const id = `${topic.chapterId} ${topic.topic}`;
    if (hasApplicationGap(topic)) {
      add(applyTopic(id, topic));
      continue;
    }
    const lesson = lessons.find((item) => item.id === topic.lessonId && item.hasMaterial);
    add({
      id: `review ${id}`,
      kind: "review",
      title: endSentence(`כדאי לחזור על ${topic.topic}`),
      reason: topicReason(topic),
      action: lesson ? link(routes.lesson(lesson.chapterId, lesson.id)) : topicRound(topic),
      actionLabel: lesson ? "לשיעור" : "תרגול",
    });
  }

  const gap = topics.filter((topic) => topic.level !== "weak").find(hasApplicationGap);
  const overall = overallAspects(results);
  if (gap) add(applyTopic(`${gap.chapterId} ${gap.topic}`, gap));
  else if (hasApplicationGap(overall) && !items.some((item) => item.kind === "apply")) {
    add({
      id: "apply",
      kind: "apply",
      title: "ההגדרות ברורות לך, אבל עוד קשה ליישם אותן.",
      reason: applicationReason(overall),
      action: round({ mode: "open", difficulty: 3, count: 3 }),
      actionLabel: "תרגול מקרים",
    });
  }

  const open = openQuestionAdvice(results);
  if (open) {
    add({
      id: "open",
      kind: "open",
      title: "מומלץ לתרגל שאלות פתוחות.",
      reason:
        open.type === "low"
          ? `הממוצע שלך בשאלות פתוחות הוא ${open.open}, לעומת ${open.closed} בשאלות סגורות.`
          : `ענית על ${open.closed} שאלות סגורות ועל ${open.open === 0 ? "אף שאלה פתוחה" : countLabel(open.open, "שאלה פתוחה אחת", "שאלות פתוחות")}. בבגרות השאלות פתוחות.`,
      action: round({ mode: "open" }),
      actionLabel: "תרגול",
    });
  }

  if (mistakes.repeated > 0 || mistakes.open >= MANY_MISTAKES) {
    add({
      id: "mistakes",
      kind: "mistakes",
      title: mistakes.repeated > 0 ? "יש טעויות שחוזרות על עצמן." : "כדאי לתקן את הטעויות.",
      reason:
        mistakes.repeated > 0
          ? `${countLabel(mistakes.repeated, "שאלה אחת נענתה", "שאלות נענו")} לא נכון יותר מפעם אחת.`
          : `${mistakes.open} שאלות עוד לא נענו נכון.`,
      action: round({ focus: "mistakes", count: Math.min(10, mistakes.open) }),
      actionLabel: "תיקון טעויות",
    });
  }

  if (evidence.cardsDue >= MANY_CARDS) {
    add({
      id: "flashcards",
      kind: "flashcards",
      title: "הגיע הזמן לחזור על הכרטיסיות.",
      reason: `${evidence.cardsDue} כרטיסיות מחכות לחזרה.`,
      action: round({ mode: "flashcards", count: Math.min(20, evidence.cardsDue) }),
      actionLabel: "לכרטיסיות",
    });
  }

  if (gaps.length > 0) {
    const [{ dimension, times, answers }] = gaps;
    add({
      id: `rubric ${dimension}`,
      kind: "rubric",
      title: rubricAdvice[dimension],
      reason: `זה חסר ב־${times} מתוך ${answers} התשובות הפתוחות האחרונות.`,
      action: round({ mode: "open", count: 3 }),
      actionLabel: "תרגול",
    });
  }

  const failed = lessons
    .filter((lesson) => lesson.isCompleted && lesson.hasMaterial)
    .filter((lesson) => lesson.checkScore !== null && lesson.checkScore < LOW_CHECK)
    .filter((lesson) => !weak.slice(0, MAX_WEAK).some((topic) => topic.lessonId === lesson.id))
    .sort((a, b) => a.checkScore! - b.checkScore!)[0];
  if (failed) {
    add({
      id: `lesson ${failed.id}`,
      kind: "lesson",
      title: `כדאי לקרוא שוב את השיעור ״${failed.title}״.`,
      reason: `השיעור סומן כהושלם, והציון הטוב ביותר במבחן שבסופו הוא ${failed.checkScore}.`,
      action: link(routes.lesson(failed.chapterId, failed.id)),
      actionLabel: "לשיעור",
    });
  }

  const trends = chapterTrends(results).filter((trend) => chapterTitles.has(trend.chapterId));
  const [drop] = trends.filter((trend) => trend.after < trend.before);
  if (drop) {
    add({
      id: `decline ${drop.chapterId}`,
      kind: "decline",
      title: `הציונים בנושא ${chapterTitles.get(drop.chapterId)} ירדו.`,
      reason: `הממוצע ירד מ־${drop.before} ל־${drop.after} בתשובות האחרונות.`,
      action: round({ chapterId: drop.chapterId }),
      actionLabel: "תרגול",
    });
  }

  if (exam) {
    add({
      id: `exam ${exam.type}`,
      kind: "exam",
      title: exam.type === "oral" ? "כדאי להתנסות בבחינה בעל פה." : "כדאי להתנסות בבחינה בכתב.",
      reason: exam.reason,
      action: link(exam.type === "oral" ? routes.oralExam : routes.simulator),
      actionLabel: "לבחינה",
    });
  }

  const better = trends
    .filter((trend) => trend.after > trend.before && trend.after >= 60)
    .sort((a, b) => b.after - b.before - (a.after - a.before));
  for (const trend of better.slice(0, MAX_PROGRESS)) {
    add({
      id: `progress ${trend.chapterId}`,
      kind: "progress",
      title: endSentence(`השתפרת מאוד בנושא ${chapterTitles.get(trend.chapterId)}`),
      reason: `הממוצע עלה מ־${trend.before} ל־${trend.after} בתשובות האחרונות.`,
      action: null,
      actionLabel: "",
    });
  }
  return items;
}

function applyTopic(id: string, topic: TopicInsight): Recommendation {
  return {
    id: `apply ${id}`,
    kind: "apply",
    title: `ההגדרה של ${topic.topic} ברורה לך, אבל עוד קשה ליישם אותה.`,
    reason: applicationReason(topic),
    action: topicRound(topic),
    actionLabel: "תרגול מקרים",
  };
}

const EXAM_REST_DAYS = 14;
const DAY_MS = 86_400_000;

/**
 * Suggests a whole exam when enough was learned or the real one is near, and none of that kind
 * was taken lately. The kind that was not taken for longer comes first.
 */
export function examAdvice({
  lessons,
  daysLeft,
  lastOral,
  lastWritten,
  now,
}: {
  lessons: LessonFact[];
  daysLeft: number | null;
  lastOral: string | null;
  lastWritten: string | null;
  now: Date;
}): ExamAdvice {
  const taught = lessons.filter((lesson) => lesson.hasMaterial);
  const done = taught.filter((lesson) => lesson.isCompleted).length;
  const isNear = daysLeft !== null && daysLeft <= 30;
  if (done === 0 || (!isNear && done / taught.length < 0.4)) return null;
  const rested = [
    { type: "written" as const, last: lastWritten },
    { type: "oral" as const, last: lastOral },
  ]
    .map((item) => ({ ...item, time: item.last ? Date.parse(item.last) : 0 }))
    .filter((item) => now.getTime() - item.time >= EXAM_REST_DAYS * DAY_MS)
    .sort((a, b) => a.time - b.time)[0];
  if (!rested) return null;
  const learned = `השלמת ${done} מתוך ${taught.length} השיעורים שיש להם חומר`;
  const since = rested.last
    ? `ועברו ${Math.floor((now.getTime() - rested.time) / DAY_MS)} ימים מהבחינה האחרונה`
    : "ועוד לא עשית בחינה כזאת";
  return { type: rested.type, reason: `${learned}, ${since}.` };
}
