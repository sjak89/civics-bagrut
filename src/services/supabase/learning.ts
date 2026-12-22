import "server-only";

import { cache } from "react";

import { routes } from "@/config/navigation";
import { requireSession } from "@/lib/auth/session";
import { countLabel, formatDuration } from "@/lib/format";
import { chapterProgress } from "@/lib/progress";
import {
  activityGrid,
  addDays,
  currentWeek,
  israelDate,
  shortDate,
  streakDays,
  weekStart,
  type DayRecord,
} from "@/lib/study-days";
import { unwrap } from "@/lib/supabase/result";
import type {
  AppNotification,
  Chapter,
  ChapterIcon,
  Lesson,
  LessonState,
  WeakTopic,
} from "@/types/domain";

import type { LearningService } from "../contracts";

const GRADE_WEEKS = 8;
const WEAK_BELOW = 85;

/** The curriculum with this student's progress in it. Loaded once per request. */
export const loadCourse = cache(async () => {
  const { supabase, userId } = await requireSession();
  const [chapterRows, progressRows, masteryRows, sourceRows, contentRows] = await Promise.all([
    supabase
      .from("curriculum_chapters")
      .select(
        "id, owner_id, icon, title, description, lessons (id, owner_id, title, estimated_minutes, position, is_published)",
      )
      .eq("is_published", true)
      .order("owner_id", { nullsFirst: true })
      .order("position")
      .order("owner_id", { referencedTable: "lessons", nullsFirst: true })
      .order("position", { referencedTable: "lessons" })
      .then(unwrap),
    supabase
      .from("learning_progress")
      .select("lesson_id, status, last_position, check_score")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .then(unwrap),
    supabase
      .from("chapter_mastery")
      .select("chapter_id, mastery")
      .eq("user_id", userId)
      .then(unwrap),
    supabase
      .from("lesson_sources")
      .select("lesson_id, concept_count")
      .eq("user_id", userId)
      .then(unwrap),
    supabase
      .from("lesson_contents")
      .select("lesson_id, status, minutes:content->minutes")
      .eq("user_id", userId)
      .then(unwrap),
  ]);

  const progress = new Map(progressRows.map((row) => [row.lesson_id, row]));
  const concepts = new Map(sourceRows.map((row) => [row.lesson_id, row.concept_count ?? 0]));
  const contents = new Map(contentRows.map((row) => [row.lesson_id, row]));
  const mastery = new Map(masteryRows.map((row) => [row.chapter_id, row.mastery]));

  const toLesson = (row: (typeof chapterRows)[number]["lessons"][number]): Lesson => {
    const done = progress.get(row.id);
    const content = contents.get(row.id);
    const conceptCount = concepts.get(row.id) ?? 0;
    // Written by the app itself, once the lesson has a text.
    const minutes = content?.minutes as number | null | undefined;
    return {
      id: row.id,
      title: row.title,
      minutes: minutes ?? row.estimated_minutes,
      completed: done?.status === "completed",
      state: lessonState(conceptCount, content?.status, minutes != null),
      conceptCount,
      position: done?.last_position ?? 0,
      checkScore: done?.check_score ?? null,
    };
  };
  const chapters = chapterRows
    .map((row) => ({
      id: row.id,
      icon: row.icon as ChapterIcon,
      title: row.title,
      description: row.description,
      isOwn: row.owner_id !== null,
      mastery: mastery.get(row.id) ?? null,
      lessons: row.lessons
        .filter((lesson) => lesson.is_published)
        // A private lesson exists only because of the student's files. When they are deleted,
        // nothing is left to teach in it.
        .filter((lesson) => lesson.owner_id === null || concepts.has(lesson.id))
        .map(toLesson),
    }))
    .filter((chapter) => !chapter.isOwn || chapter.lessons.length > 0)
    .map((chapter, index): Chapter => ({ ...chapter, order: index + 1 }));
  return { chapters, lastLessonId: progressRows[0]?.lesson_id ?? null };
});

function lessonState(concepts: number, status: string | undefined, hasText: boolean): LessonState {
  if (hasText) return "ready";
  if (concepts === 0) return "no-material";
  if (status === "waiting" || status === "writing") return "writing";
  return status === "failed" ? "failed" : "unwritten";
}

const loadDays = cache(async () => {
  const { supabase, userId } = await requireSession();
  const today = israelDate();
  const rows = await supabase
    .from("study_statistics")
    .select("study_date, study_seconds, answers_total, lessons_completed")
    .eq("user_id", userId)
    .gte("study_date", addDays(today, -400))
    .then(unwrap);
  const days = rows.map((row): DayRecord => ({
    date: row.study_date,
    seconds: row.study_seconds,
    actions: row.answers_total + row.lessons_completed,
  }));
  return { days, today };
});

/**
 * Continues the lesson the student touched last, then its chapter, then the first unfinished
 * chapter. Lessons that the student has material for come first.
 */
async function nextLesson() {
  const { chapters, lastLessonId } = await loadCourse();
  const all = chapters.flatMap((chapter) => chapter.lessons.map((lesson) => ({ chapter, lesson })));
  const open = all.filter(({ lesson }) => !lesson.completed);
  const taught = open.filter(({ lesson }) => lesson.state !== "no-material");
  const candidates = taught.length > 0 ? taught : open.length > 0 ? open : all;
  const last = all.find(({ lesson }) => lesson.id === lastLessonId);
  const next =
    candidates.find((item) => item.lesson.id === lastLessonId) ??
    candidates.find((item) => item.chapter === last?.chapter) ??
    candidates[0];
  if (!next) return null;
  return { chapterId: next.chapter.id, chapterTitle: next.chapter.title, lesson: next.lesson };
}

async function weakTopics(): Promise<WeakTopic[]> {
  const { chapters } = await loadCourse();
  return chapters
    .flatMap((chapter) =>
      chapter.mastery === null || chapter.mastery >= WEAK_BELOW
        ? []
        : [{ chapterId: chapter.id, title: chapter.title, mastery: chapter.mastery }],
    )
    .sort((a, b) => a.mastery - b.mastery)
    .slice(0, 3);
}

export const learningService: LearningService = {
  async getChapters() {
    return (await loadCourse()).chapters;
  },
  async getChapter(id) {
    return (await loadCourse()).chapters.find((chapter) => chapter.id === id) ?? null;
  },
  async getSummary() {
    const [{ chapters }, { days, today }] = await Promise.all([loadCourse(), loadDays()]);
    const totals = chapters.map(chapterProgress);
    const lessonsCompleted = totals.reduce((sum, item) => sum + item.completed, 0);
    const lessonsTotal = totals.reduce((sum, item) => sum + item.total, 0);
    const graded = chapters.flatMap((chapter) =>
      chapter.mastery === null ? [] : [chapter.mastery],
    );
    return {
      lessonsCompleted,
      lessonsTotal,
      overallProgress: lessonsTotal ? Math.round((lessonsCompleted / lessonsTotal) * 100) : 0,
      averageGrade: graded.length
        ? Math.round(graded.reduce((sum, grade) => sum + grade, 0) / graded.length)
        : null,
      studyMinutesThisWeek: currentWeek(days, today).reduce((sum, day) => sum + day.minutes, 0),
      streakDays: streakDays(days, today),
    };
  },
  getNextLesson: nextLesson,
  async getTodayPlan() {
    const next = await nextLesson();
    if (!next) return [];
    return [
      {
        id: "lesson",
        kind: "lesson",
        title: next.lesson.title,
        minutes: next.lesson.minutes,
        href: routes.lesson(next.chapterId, next.lesson.id),
      },
      {
        id: "practice",
        kind: "practice",
        title: "תרגול שאלות סגורות",
        minutes: 10,
        href: routes.practiceMode("multiple-choice"),
      },
      {
        id: "flashcards",
        kind: "flashcards",
        title: "חזרה על מושגים בכרטיסיות",
        minutes: 5,
        href: routes.practiceMode("flashcards"),
      },
    ];
  },
  getWeakTopics: weakTopics,
  async getStatistics() {
    const { supabase, userId } = await requireSession();
    const { days, today } = await loadDays();
    const grades = await supabase
      .from("weekly_grades")
      .select("week_start, grade")
      .eq("user_id", userId)
      .gte("week_start", addDays(weekStart(today), -7 * (GRADE_WEEKS - 1)))
      .order("week_start")
      .then(unwrap);
    return {
      week: currentWeek(days, today),
      grades: grades.flatMap((row) =>
        row.week_start === null || row.grade === null
          ? []
          : [{ label: shortDate(row.week_start), grade: row.grade }],
      ),
      activity: activityGrid(days, today),
    };
  },
  /** Reminders that follow from the student's own data. */
  async getNotifications() {
    const [next, [weakest], { days, today }] = await Promise.all([
      nextLesson(),
      weakTopics(),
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
    if (weakest) {
      items.push({
        id: "weak-topic",
        title: `כדאי לחזור על ${weakest.title}`,
        body: `הציון הממוצע בפרק הוא ${weakest.mastery}`,
        href: routes.chapter(weakest.chapterId),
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
