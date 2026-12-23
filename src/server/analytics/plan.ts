import { z } from "zod";

import { routes } from "@/config/navigation";
import { countLabel } from "@/lib/format";
import { addDays, israelDate, type DayRecord } from "@/lib/study-days";
import type { StudyAction, TopicInsight } from "@/types/domain";

import { hasApplicationGap } from "./mastery";
import { round, topicReason, topicRound, weakestFirst, type LessonFact } from "./recommend";

const roundInput = z.object({
  mode: z.enum(["multiple-choice", "open", "fill-blank", "matching", "flashcards", "mixed"]),
  focus: z.enum(["all", "mistakes", "weak"]),
  chapterId: z.string().optional(),
  topic: z.string().optional(),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable(),
  count: z.int().min(1).max(20),
});

/** A step as it is stored in `study_plans`. Links are made when it is read. */
export const planStepSchema = z.object({
  id: z.string().max(400),
  kind: z.enum(["lesson", "practice", "flashcards", "mistakes", "oral", "written", "materials"]),
  title: z.string().max(400),
  reason: z.string().max(400),
  minutes: z.int().min(1).max(300),
  /** For a lesson. */
  lesson: z.object({ id: z.string(), chapterId: z.string() }).optional(),
  /** For practice, mistakes and flashcards. */
  round: roundInput.optional(),
});
export type StoredStep = z.infer<typeof planStepSchema>;

export interface PlanInput {
  /** yyyy-mm-dd in Israel time. */
  today: string;
  /** Days until the exam, or null without a date in the future. */
  daysLeft: number | null;
  goalMinutes: number;
  days: DayRecord[];
  /** In the order in which they should be learned. */
  lessons: LessonFact[];
  topics: TopicInsight[];
  cards: { due: number; fresh: number };
  openMistakes: number;
  needsOpenQuestions: boolean;
  exam: "oral" | "written" | null;
}

const MIN_MINUTES = 15;
/** A day may be this much longer than planned, so that a step is not dropped over a minute. */
const SLACK = 1.15;
const HISTORY_DAYS = 14;
const MIN_ACTIVE_DAYS = 4;
const BREAK_DAYS = 5;
const MAX_LESSONS = 4;
/** With this many weak topics, repairing them comes before new material. */
const MANY_WEAK = 3;

const inputOf = (action: StudyAction) => (action.type === "round" ? action.input : undefined);

/** How long today should be: the student's goal, or less when they really study much less. */
function budgetOf({ today, goalMinutes, days }: PlanInput) {
  const from = addDays(today, -HISTORY_DAYS);
  const active = days.filter(
    (day) => day.date >= from && day.date < today && Math.round(day.seconds / 60) > 0,
  );
  const goal = Math.max(MIN_MINUTES, goalMinutes);
  if (active.length < MIN_ACTIVE_DAYS) return { minutes: goal, usual: null };
  const usual = Math.round(active.reduce((sum, day) => sum + day.seconds, 0) / active.length / 60);
  if (usual >= goal * 0.6) return { minutes: goal, usual: null };
  const minutes = Math.max(MIN_MINUTES, Math.ceil((usual * 1.2) / 5) * 5);
  return minutes < goal ? { minutes, usual } : { minutes: goal, usual: null };
}

/** Days since the last study day, or null when there was none. */
function breakLength({ today, days }: PlanInput) {
  const last = days
    .filter((day) => day.date < today && (day.seconds >= 60 || day.actions > 0))
    .map((day) => day.date)
    .sort()
    .at(-1);
  return last ? Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000) : null;
}

/** New lessons for today, so that all of them fit before the exam with a week for review. */
function lessonsToday(open: number, daysLeft: number | null) {
  if (daysLeft === null) return 1;
  const days = daysLeft > 14 ? daysLeft - 7 : Math.max(1, daysLeft);
  return Math.min(MAX_LESSONS, Math.max(1, Math.ceil(open / days)));
}

/**
 * Builds the plan of a day from what the student has, did and finds hard. `spent` is the time
 * of steps that were already done today, when the plan is replaced in the middle of the day.
 */
export function makePlan(input: PlanInput, spent = 0) {
  const { today, daysLeft, topics, cards, openMistakes } = input;
  const { minutes, usual } = budgetOf(input);
  const taught = input.lessons.filter((lesson) => lesson.hasMaterial && !lesson.isCompleted);
  const hasMaterial = input.lessons.some((lesson) => lesson.hasMaterial);

  // Topics that were practised today or yesterday wait, so that the others get a turn.
  const yesterday = addDays(today, -1);
  const isFresh = (topic: TopicInsight) => israelDate(new Date(topic.lastAnsweredAt)) >= yesterday;
  const weak = topics
    .filter((topic) => topic.level === "weak")
    .sort((a, b) => Number(isFresh(a)) - Number(isFresh(b)) || weakestFirst(a, b));

  const lessonSteps = taught
    .slice(0, lessonsToday(taught.length, daysLeft))
    .map((lesson): StoredStep => ({
      id: `lesson ${lesson.id}`,
      kind: "lesson",
      title: lesson.title,
      reason: "השיעור הבא שיש לו חומר ועוד לא הושלם.",
      minutes: lesson.minutes,
      lesson: { id: lesson.id, chapterId: lesson.chapterId },
    }));
  const weakSteps = weak.slice(0, 2).map((topic): StoredStep => ({
    id: `topic ${topic.chapterId} ${topic.topic}`,
    kind: "practice",
    title: hasApplicationGap(topic) ? `יישום של ${topic.topic}` : `חיזוק: ${topic.topic}`,
    reason: topicReason(topic),
    minutes: 10,
    round: inputOf(topicRound(topic)),
  }));
  const cardStep = (count: number, reason: string): StoredStep => ({
    id: "flashcards",
    kind: "flashcards",
    title: "חזרה על מושגים בכרטיסיות",
    reason,
    minutes: Math.min(10, Math.max(3, Math.ceil(count / 3))),
    round: inputOf(round({ mode: "flashcards", count })),
  });

  const steps: StoredStep[] = [];
  if (!hasMaterial) {
    steps.push({
      id: "materials",
      kind: "materials",
      title: "העלאת חומר לימוד",
      reason: "השיעורים והשאלות נכתבים מהקבצים שלך.",
      minutes: 5,
    });
  }
  if (cards.due > 0) {
    const count = Math.min(20, cards.due);
    steps.push(
      cardStep(count, `${countLabel(cards.due, "כרטיסייה אחת מחכה", "כרטיסיות מחכות")} לחזרה.`),
    );
  }
  const [first, second] =
    weak.length >= MANY_WEAK ? [weakSteps[0], lessonSteps[0]] : [lessonSteps[0], weakSteps[0]];
  if (first) steps.push(first);
  if (second) steps.push(second);
  if (openMistakes >= 3) {
    const count = Math.min(10, openMistakes);
    steps.push({
      id: "mistakes",
      kind: "mistakes",
      title: "תיקון טעויות",
      reason: `${openMistakes} שאלות עוד לא נענו נכון.`,
      minutes: count,
      round: inputOf(round({ focus: "mistakes", count })),
    });
  }
  if (input.needsOpenQuestions) {
    steps.push({
      id: "open",
      kind: "practice",
      title: "תרגול שאלות פתוחות",
      reason: "השאלות הפתוחות הן החלק שצריך הכי הרבה תרגול.",
      minutes: 12,
      round: inputOf(round({ mode: "open", count: 3 })),
    });
  }
  if (input.exam) {
    const isOral = input.exam === "oral";
    steps.push({
      id: input.exam,
      kind: input.exam,
      title: isOral ? "בחינה קצרה בעל פה" : "בחינה קצרה בכתב",
      reason: "עברו לפחות שבועיים בלי בחינה כזאת.",
      minutes: isOral ? 7 : 60,
    });
  }
  steps.push(...lessonSteps.slice(1), ...weakSteps.slice(1));
  // Questions are written from the documents, so without them there is nothing to practise.
  if (hasMaterial) {
    steps.push({
      id: "mixed",
      kind: "practice",
      title: "תרגול מעורב",
      reason:
        topics.length === 0
          ? "אחרי כמה תשובות אפשר יהיה לדעת מה חזק ומה צריך חיזוק."
          : "שומר על מה שכבר למדת.",
      minutes: 10,
      round: inputOf(round({})),
    });
  }
  if (cards.due === 0 && cards.fresh > 0) {
    steps.push(cardStep(Math.min(10, cards.fresh), "מושגים שעוד לא ראית בכרטיסיות."));
  }

  const limit = minutes * SLACK;
  let total = spent;
  const chosen = steps.filter((step) => {
    // A long lesson still opens the day of a student with a short goal.
    const isMain = step === lessonSteps[0] && total <= minutes / 2;
    if (!isMain && total + step.minutes > limit) return false;
    total += step.minutes;
    return true;
  });

  return { minutes, note: noteOf(input, taught.length, usual, minutes), steps: chosen };
}

function noteOf(input: PlanInput, openLessons: number, usual: number | null, minutes: number) {
  const pause = breakLength(input);
  if (pause !== null && pause >= BREAK_DAYS) {
    return `חוזרים אחרי הפסקה של ${pause} ימים.`;
  }
  if (usual !== null) {
    return `בשבועיים האחרונים למדת בערך ${usual} דקות ביום, ולכן התוכנית היא ל־${minutes} דקות ולא ליעד המלא.`;
  }
  if (input.daysLeft !== null && openLessons > 0) {
    const days = countLabel(input.daysLeft, "יום אחד", "ימים");
    return `${days} לבגרות, ו${openLessons === 1 ? "נשאר שיעור אחד" : `נשארו ${openLessons} שיעורים`} עם חומר.`;
  }
  return null;
}

/** What the student did since the plan was made. */
export interface PlanProgress {
  completedLessons: Set<string>;
  practice: { topic: string; format: string }[];
  /** Rounds that were answered to the end. */
  rounds: { mode: string; focus: string }[];
  cardRatings: number;
  hasMaterial: boolean;
  oralExams: number;
  writtenExams: number;
}

export function isStepDone(step: StoredStep, progress: PlanProgress) {
  // A round can come out shorter than what was asked for.
  const enough = Math.ceil((step.round?.count ?? 1) * 0.6);
  switch (step.kind) {
    case "lesson":
      return progress.completedLessons.has(step.lesson?.id ?? "");
    case "materials":
      return progress.hasMaterial;
    case "oral":
      return progress.oralExams > 0;
    case "written":
      return progress.writtenExams > 0;
    case "flashcards":
      return progress.cardRatings >= enough;
    case "mistakes":
      return progress.rounds.some((item) => item.focus === "mistakes");
    case "practice": {
      const { topic, mode } = step.round ?? {};
      if (!topic && mode === "mixed") {
        return progress.rounds.some((item) => item.mode !== "flashcards" && item.focus === "all");
      }
      const fitting = progress.practice.filter(
        (item) => (!topic || item.topic === topic) && (mode === "mixed" || item.format === mode),
      );
      return fitting.length >= enough;
    }
  }
}

export function actionOf(step: StoredStep): StudyAction {
  if (step.lesson) {
    return { type: "link", href: routes.lesson(step.lesson.chapterId, step.lesson.id) };
  }
  if (step.round) return { type: "round", input: step.round };
  const pages = { oral: routes.oralExam, written: routes.simulator, materials: routes.materials };
  return {
    type: "link",
    href: step.kind in pages ? pages[step.kind as keyof typeof pages] : routes.practice,
  };
}
