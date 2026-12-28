import "server-only";

import { cache } from "react";
import { z } from "zod";

import { routes } from "@/config/navigation";
import { oralExamModes } from "@/features/oral-exam/modes";
import { roundTitle } from "@/features/practice/modes";
import { requireSession } from "@/lib/auth/session";
import { countLabel, formatDuration } from "@/lib/format";
import { keep } from "@/lib/kept";
import {
  activityGrid,
  addDays,
  currentWeek,
  israelDate,
  shortDate,
  streakDays,
  weeklyMinutes,
  weekStart,
} from "@/lib/study-days";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unwrap } from "@/lib/supabase/result";
import { analyzeTopics, mean, openQuestionAdvice, type Result } from "@/server/analytics/mastery";
import {
  actionOf,
  isStepDone,
  makePlan,
  planStepSchema,
  type PlanProgress,
  type StoredStep,
} from "@/server/analytics/plan";
import { examAdvice, recommend, weakestFirst, type LessonFact } from "@/server/analytics/recommend";
import type {
  AppNotification,
  CardRating,
  GradePoint,
  GradeSource,
  History,
  HistoryItem,
  HistoryKind,
  OpenGrade,
  OralExamMode,
  PracticeFocus,
  PracticeMode,
  StudyPlan,
} from "@/types/domain";

import type { AnalyticsService } from "../contracts";
import { loadCourse, loadDays, nextLesson } from "./learning";
import { findGaps } from "./practice";
import { profileService } from "./profile";

const DAY_MS = 86_400_000;
const PAGE = 1000;
/** The newest results are what counts. This many cover months of daily practice. */
const RESULT_PAGES = 4;
const GRADE_WEEKS = 12;
const EXAMS_SHOWN = 12;
const REPEATED_SHOWN = 5;
const GAP_ANSWERS = 10;
const LONG_TERM_DAYS = 14;
const RETENTION_DAYS = 30;
const RETENTION_MIN = 5;
const HISTORY_PAGE = 40;

/* ---------- What is saved ---------- */

const loadResults = cache(async (): Promise<Result[]> => {
  "use cache: private";
  keep();
  const { supabase, userId } = await requireSession();
  const results: Result[] = [];
  for (let page = 0; page < RESULT_PAGES; page++) {
    const rows = unwrap(
      await supabase
        .from("learning_results")
        .select("*")
        .eq("user_id", userId)
        .order("answered_at", { ascending: false })
        .order("item_id")
        .range(page * PAGE, (page + 1) * PAGE - 1),
    );
    // Columns of a view are nullable in the generated types. These never are.
    for (const row of rows) {
      results.push({
        source: row.source as Result["source"],
        itemId: row.item_id!,
        at: row.answered_at!,
        chapterId: row.chapter_id,
        lessonId: row.lesson_id,
        topic: row.topic!,
        format: row.format!,
        score: row.score!,
        knowledge: row.knowledge,
        application: row.application,
      });
    }
    if (rows.length < PAGE) break;
  }
  return results;
});

/** Practice questions that were answered wrong at least once. */
const loadMistakes = cache(async () => {
  "use cache: private";
  keep();
  const { supabase, userId } = await requireSession();
  const rows = await fetchAll((from, to) =>
    supabase
      .from("question_results")
      .select(
        "question_id, wrong_answers, last_correct, question:practice_questions!inner(topic, prompt, is_published)",
      )
      .eq("user_id", userId)
      .gt("wrong_answers", 0)
      .order("wrong_answers", { ascending: false })
      .order("question_id")
      .range(from, to),
  );
  // Questions whose material was deleted cannot be practised any more.
  const open = rows.filter((row) => !row.last_correct && row.question.is_published);
  return {
    questions: rows.length,
    repaired: rows.filter((row) => row.last_correct).length,
    open: open.length,
    repeated: open
      .filter((row) => row.wrong_answers! >= 2)
      .map((row) => ({
        id: row.question_id!,
        topic: row.question.topic,
        prompt: row.question.prompt,
        wrongAnswers: row.wrong_answers!,
      })),
  };
});

const loadCards = cache(async () => {
  "use cache: private";
  keep();
  const { supabase, userId } = await requireSession();
  const [reviews, cards] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("flashcard_reviews")
        .select("flashcard_id, interval_days, due_at, card:flashcards!inner(id)")
        .eq("user_id", userId)
        .eq("card.is_published", true)
        .order("flashcard_id")
        .range(from, to),
    ),
    supabase
      .from("flashcards")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true),
  ]);
  if (cards.error) throw new Error(`Counting flashcards failed: ${cards.error.message}`);
  const now = Date.now();
  return {
    reviewed: reviews.length,
    due: reviews.filter((row) => Date.parse(row.due_at) <= now).length,
    longTerm: reviews.filter((row) => row.interval_days >= LONG_TERM_DAYS).length,
    fresh: Math.max(0, (cards.count ?? 0) - reviews.length),
  };
});

const loadExams = cache(async () => {
  "use cache: private";
  keep();
  const { supabase, userId } = await requireSession();
  const [oral, written] = await Promise.all([
    supabase
      .from("oral_examinations")
      .select("id, mode, ended_at, report:examination_reports(overall_score)")
      .eq("user_id", userId)
      .in("status", ["grading", "completed"])
      .order("ended_at")
      .then(unwrap),
    supabase
      .from("written_exams")
      .select("id, title, submitted_at, grade")
      .eq("user_id", userId)
      .not("submitted_at", "is", null)
      .order("submitted_at")
      .then(unwrap),
  ]);
  return {
    oral: oral.map((row) => ({
      id: row.id,
      at: row.ended_at!,
      title: oralExamModes[row.mode as OralExamMode].title,
      grade: [row.report].flat()[0]?.overall_score ?? null,
    })),
    written: written.map((row) => ({
      id: row.id,
      at: row.submitted_at!,
      title: row.title,
      grade: row.grade,
    })),
  };
});

/* ---------- What follows from it ---------- */

const loadAnalysis = cache(async () => {
  "use cache: private";
  keep();
  const { supabase, userId } = await requireSession();
  const [{ chapters }, next, results, mistakes, cards, exams, profile, graded] = await Promise.all([
    loadCourse(),
    nextLesson(),
    loadResults(),
    loadMistakes(),
    loadCards(),
    loadExams(),
    profileService.getProfile(),
    supabase
      .from("student_answers")
      .select("dimensions:feedback->dimensions")
      .eq("user_id", userId)
      .not("feedback", "is", null)
      .order("created_at", { ascending: false })
      .limit(GAP_ANSWERS)
      .then(unwrap),
  ]);
  const chapterTitles = new Map(chapters.map((chapter) => [chapter.id, chapter.title]));
  const topics = analyzeTopics(results, chapterTitles);
  const lessons = chapters.flatMap((chapter) =>
    chapter.lessons.map((lesson): LessonFact => ({
      id: lesson.id,
      chapterId: chapter.id,
      title: lesson.title,
      minutes: lesson.minutes,
      isCompleted: lesson.completed,
      hasMaterial: lesson.state !== "no-material",
      checkScore: lesson.checkScore,
    })),
  );
  const { examDate } = profile.preferences;
  const left = examDate
    ? Math.round((Date.parse(examDate) - Date.parse(israelDate())) / DAY_MS)
    : 0;
  const daysLeft = left > 0 ? left : null;
  const exam = examAdvice({
    lessons,
    daysLeft,
    lastOral: exams.oral.at(-1)?.at ?? null,
    lastWritten: exams.written.at(-1)?.at ?? null,
    now: new Date(),
  });
  return {
    results,
    topics,
    lessons,
    nextLessonId: next?.lesson.id ?? null,
    mistakes,
    cards,
    exam,
    daysLeft,
    goalMinutes: profile.preferences.dailyGoalMinutes,
    recommendations: recommend({
      results,
      topics,
      chapterTitles,
      lessons,
      mistakes: { open: mistakes.open, repeated: mistakes.repeated.length },
      cardsDue: cards.due,
      gaps: findGaps(graded as unknown as Pick<OpenGrade, "dimensions">[]),
      exam,
    }),
  };
});

const loadInsights = cache(async () => {
  const { topics, recommendations } = await loadAnalysis();
  return {
    weak: topics.filter((topic) => topic.level === "weak").sort(weakestFirst),
    strong: topics
      .filter((topic) => topic.level === "strong")
      .sort((a, b) => b.score - a.score || b.answers - a.answers),
    undecided: topics.filter((topic) => topic.level === "unknown").length,
    recommendations,
  };
});

/* ---------- The plan ---------- */

async function buildPlan(spent = 0) {
  const [analysis, { days, today }] = await Promise.all([loadAnalysis(), loadDays()]);
  const { lessons, nextLessonId, topics, results } = analysis;
  // The lesson that the student is in the middle of goes first, and then its chapter.
  const at = lessons.findIndex((lesson) => lesson.id === nextLessonId);
  const ordered = at < 0 ? lessons : [...lessons.slice(at), ...lessons.slice(0, at)];
  return makePlan(
    {
      today,
      daysLeft: analysis.daysLeft,
      goalMinutes: analysis.goalMinutes,
      days,
      lessons: ordered,
      topics,
      cards: analysis.cards,
      openMistakes: analysis.mistakes.open,
      needsOpenQuestions: openQuestionAdvice(results) !== null,
      exam: analysis.exam?.type ?? null,
    },
    spent,
  );
}

async function readPlan() {
  const { supabase, userId } = await requireSession();
  const row = unwrap(
    await supabase
      .from("study_plans")
      .select("steps, note, created_at")
      .eq("user_id", userId)
      .eq("plan_date", israelDate())
      // React answers a repeated GET of one page from memory. With a signal it asks again,
      // so that a plan that was just saved is found.
      .abortSignal(new AbortController().signal)
      .maybeSingle(),
  );
  // A plan from an older version of the app is made again.
  const steps = z.array(planStepSchema).safeParse(row?.steps);
  return row && steps.success
    ? { steps: steps.data, note: row.note, createdAt: row.created_at }
    : null;
}

async function savePlan(
  plan: { minutes: number; note: string | null; steps: StoredStep[] },
  keep: boolean,
) {
  const { supabase, userId } = await requireSession();
  unwrap(
    await supabase.from("study_plans").upsert(
      {
        user_id: userId,
        plan_date: israelDate(),
        steps: plan.steps,
        minutes: plan.minutes,
        note: plan.note,
      },
      // Two pages that open together make one plan.
      { onConflict: "user_id,plan_date", ignoreDuplicates: keep },
    ),
  );
}

async function progressSince(since: string): Promise<PlanProgress> {
  const { supabase, userId } = await requireSession();
  const [{ lessons, results }, exams, rounds, ratings] = await Promise.all([
    loadAnalysis(),
    loadExams(),
    supabase
      .from("practice_sessions")
      .select("mode, focus")
      .eq("user_id", userId)
      .eq("status", "completed")
      .gte("completed_at", since)
      .then(unwrap),
    supabase
      .from("student_answers")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .not("rating", "is", null)
      .gte("created_at", since),
  ]);
  if (ratings.error) throw new Error(`Counting reviews failed: ${ratings.error.message}`);
  const start = Date.parse(since);
  const isNew = (item: { at: string }) => Date.parse(item.at) >= start;
  return {
    completedLessons: new Set(lessons.flatMap((item) => (item.isCompleted ? [item.id] : []))),
    hasMaterial: lessons.some((lesson) => lesson.hasMaterial),
    practice: results.filter((result) => result.source === "practice" && isNew(result)),
    rounds,
    cardRatings: ratings.count ?? 0,
    oralExams: exams.oral.filter(isNew).length,
    writtenExams: exams.written.filter(isNew).length,
  };
}

const loadPlan = cache(async (): Promise<StudyPlan> => {
  "use cache: private";
  keep();
  // Both are needed in every case, so neither waits for the other.
  const [saved] = await Promise.all([readPlan(), loadAnalysis()]);
  let plan = saved;
  if (plan) {
    // Once there is material, a plan that asked for it has lessons to offer.
    const asked = plan.steps.some((step) => step.kind === "materials");
    const { lessons } = await loadAnalysis();
    if (asked && lessons.some((lesson) => lesson.hasMaterial)) {
      await savePlan(await buildPlan(), false);
      plan = await readPlan();
    }
  } else {
    await savePlan(await buildPlan(), true);
    plan = await readPlan();
    if (!plan) {
      // What is saved for today cannot be read, so it is replaced.
      await savePlan(await buildPlan(), false);
      plan = await readPlan();
    }
  }
  if (!plan) throw new Error("Saving the study plan failed");
  const [progress, { lessons }] = await Promise.all([
    progressSince(plan.createdAt),
    loadAnalysis(),
  ]);
  return {
    note: plan.note,
    steps: plan.steps
      // A lesson disappears when its documents are deleted.
      .filter((step) => !step.lesson || lessons.some((lesson) => lesson.id === step.lesson!.id))
      .map((step) => ({
        id: step.id,
        kind: step.kind,
        title: step.title,
        reason: step.reason,
        minutes: step.minutes,
        action: actionOf(step),
        isDone: isStepDone(step, progress),
      })),
  };
});

async function renewPlan() {
  const saved = await readPlan();
  if (!saved) return (await loadPlan()).steps.length;
  const progress = await progressSince(saved.createdAt);
  const done = saved.steps.filter((step) => isStepDone(step, progress));
  const open = saved.steps.length - done.length;
  // After everything was done the student asked for more, so the time starts over.
  const spent = open === 0 ? 0 : done.reduce((sum, step) => sum + step.minutes, 0);
  const next = await buildPlan(spent);
  const kept = done.map((step) => step.id);
  const added = next.steps.filter((step) => !kept.includes(step.id));
  // Its creation time stays, so that what was done today keeps counting.
  await savePlan(
    {
      ...next,
      steps: [...done, ...added],
    },
    false,
  );
  return added.length;
}

/* ---------- Statistics ---------- */

const average = (values: number[]) => {
  const value = mean(values);
  return value === null ? null : Math.round(value);
};

const toPoints = (exams: { id: string; at: string; title: string; grade: number | null }[]) =>
  exams
    .flatMap((exam): GradePoint[] =>
      exam.grade === null
        ? []
        : [
            {
              id: exam.id,
              label: shortDate(israelDate(new Date(exam.at))),
              grade: exam.grade,
              detail: exam.title,
            },
          ],
    )
    .slice(-EXAMS_SHOWN);

async function loadRatings() {
  const { supabase, userId } = await requireSession();
  const rows = await fetchAll((from, to) =>
    supabase
      .from("student_answers")
      .select("flashcard_id, rating, created_at")
      .eq("user_id", userId)
      .not("rating", "is", null)
      .order("created_at")
      .order("id")
      .range(from, to),
  );
  const since = Date.now() - RETENTION_DAYS * DAY_MS;
  const ratings: Record<CardRating, number> = { known: 0, almost: 0, unknown: 0 };
  const seen = new Set<string>();
  for (const row of rows) {
    // The first time shows what was known before, and not what was remembered.
    if (seen.has(row.flashcard_id!) && Date.parse(row.created_at) >= since) {
      ratings[row.rating as CardRating] += 1;
    }
    seen.add(row.flashcard_id!);
  }
  const total = ratings.known + ratings.almost + ratings.unknown;
  return {
    ratings,
    retention: total < RETENTION_MIN ? null : Math.round((ratings.known / total) * 100),
  };
}

/* ---------- History ---------- */

const historyTitles: Record<HistoryKind, string> = {
  lesson: "שיעור",
  check: "מבחן בסוף שיעור",
  practice: "תרגול",
  oral: "בחינה בעל פה",
  written: "בחינה בכתב",
};

export const analyticsService: AnalyticsService = {
  getInsights: loadInsights,
  getTodayPlan: loadPlan,
  renewPlan,

  async getStatistics() {
    "use cache: private";
    keep();
    const { supabase, userId } = await requireSession();
    const [{ days, today }, results, mistakes, cards, ratings, exams, weekly, checks] =
      await Promise.all([
        loadDays(),
        loadResults(),
        loadMistakes(),
        loadCards(),
        loadRatings(),
        loadExams(),
        supabase
          .from("weekly_grades")
          .select("week_start, grade, answers")
          .eq("user_id", userId)
          .gte("week_start", addDays(weekStart(israelDate()), -7 * (GRADE_WEEKS - 1)))
          .order("week_start")
          .then(unwrap),
        fetchAll((from, to) =>
          supabase
            .from("lesson_checks")
            .select("score")
            .eq("user_id", userId)
            .order("created_at")
            .order("id")
            .range(from, to),
        ),
      ]);
    const scores: Record<GradeSource, number[]> = {
      practice: results.filter((row) => row.source === "practice").map((row) => row.score),
      check: checks.map((row) => row.score),
      oral: exams.oral.flatMap((exam) => exam.grade ?? []),
      written: exams.written.flatMap((exam) => exam.grade ?? []),
    };
    return {
      week: currentWeek(days, today),
      weeks: weeklyMinutes(days, today),
      totalMinutes: Math.round(days.reduce((sum, day) => sum + day.seconds, 0) / 60),
      activity: activityGrid(days, today),
      grades: weekly.map((row) => ({
        id: row.week_start!,
        label: shortDate(row.week_start!),
        grade: row.grade!,
        detail: countLabel(row.answers!, "תשובה אחת", "תשובות"),
      })),
      averages: (Object.keys(scores) as GradeSource[]).map((source) => ({
        source,
        average: average(scores[source]),
        count: scores[source].length,
      })),
      oral: toPoints(exams.oral),
      written: toPoints(exams.written),
      mistakes: {
        questions: mistakes.questions,
        repaired: mistakes.repaired,
        repeated: mistakes.repeated.slice(0, REPEATED_SHOWN),
        repeatedCount: mistakes.repeated.length,
      },
      cards: { reviewed: cards.reviewed, due: cards.due, longTerm: cards.longTerm, ...ratings },
    };
  },

  async getHistory({ kind, before }) {
    "use cache: private";
    keep();
    const { supabase, userId } = await requireSession();
    let query = supabase
      .from("learning_history")
      .select("*")
      .eq("user_id", userId)
      .order("happened_at", { ascending: false })
      .order("ref_id")
      .limit(HISTORY_PAGE + 1);
    if (kind) query = query.eq("kind", kind);
    if (before) query = query.lt("happened_at", before);
    const [rows, { days: records }] = await Promise.all([query.then(unwrap), loadDays()]);
    const shown = rows.slice(0, HISTORY_PAGE);
    // The next page starts before a moment, so what happened in one moment stays together.
    const extra = rows[HISTORY_PAGE]?.happened_at;
    while (shown.length > 1 && shown.at(-1)!.happened_at === extra) shown.pop();
    const minutes = new Map(records.map((day) => [day.date, Math.round(day.seconds / 60)]));

    const days: History["days"] = [];
    for (const row of shown) {
      const date = israelDate(new Date(row.happened_at!));
      if (days.at(-1)?.date !== date) {
        days.push({ date, studyMinutes: minutes.get(date) ?? 0, items: [] });
      }
      const rowKind = row.kind as HistoryKind;
      const base = {
        id: `${rowKind} ${row.ref_id}`,
        kind: rowKind,
        at: row.happened_at!,
        score: row.score,
      };
      const item: Pick<HistoryItem, "title" | "detail" | "href"> = {
        lesson: () => ({
          title: row.title!,
          detail: "שיעור שהושלם",
          href: routes.lesson(row.chapter_id!, row.ref_id!),
        }),
        check: () => ({
          title: row.title!,
          detail: historyTitles.check,
          href: routes.lesson(row.chapter_id!, row.mode!),
        }),
        practice: () => ({
          title: roundTitle(row.mode as PracticeMode, row.focus as PracticeFocus),
          detail: `${historyTitles.practice}, ${row.answered} מתוך ${row.total}`,
          href: routes.practiceRound(row.ref_id!),
        }),
        oral: () => ({
          title: oralExamModes[row.mode as OralExamMode].title,
          detail: historyTitles.oral,
          href: routes.oralExamination(row.ref_id!),
        }),
        written: () => ({
          title: row.title!,
          detail: historyTitles.written,
          href: routes.exam(row.ref_id!),
        }),
      }[rowKind]();
      days.at(-1)!.items.push({ ...base, ...item });
    }
    return { days, next: extra ? shown.at(-1)!.happened_at : null };
  },

  /** Reminders that follow from the student's own data. */
  async getNotifications() {
    const [next, insights, { days, today }] = await Promise.all([
      nextLesson(),
      loadInsights(),
      loadDays(),
    ]);
    const streak = streakDays(days, today);
    const items: AppNotification[] = [];
    if (next && !next.lesson.completed) {
      items.push({
        id: "next-lesson",
        title: "השיעור הבא מחכה",
        body: `״${next.lesson.title}״, ${formatDuration(next.lesson.minutes)}`,
        href: routes.lesson(next.chapterId, next.lesson.id),
      });
    }
    const [advice] = insights.recommendations;
    if (advice) {
      items.push({
        id: "recommendation",
        title: advice.title,
        body: advice.reason,
        href: advice.action?.type === "link" ? advice.action.href : routes.statistics,
      });
    }
    if (streak >= 2) {
      items.push({
        id: "streak",
        title: `${countLabel(streak, "יום אחד", "ימי למידה")} ברצף`,
        body: "כל הכבוד, ממשיכים ככה",
        href: routes.statistics,
      });
    }
    return items;
  },
};
