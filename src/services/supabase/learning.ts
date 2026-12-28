import "server-only";

import { cache } from "react";

import { requireSession } from "@/lib/auth/session";
import { keep } from "@/lib/kept";
import { totalPoints } from "@/lib/points";
import { chapterProgress } from "@/lib/progress";
import { addDays, currentWeek, israelDate, streakDays, type DayRecord } from "@/lib/study-days";
import { unwrap } from "@/lib/supabase/result";
import type { Chapter, ChapterIcon, Lesson, LessonState } from "@/types/domain";

import type { LearningService } from "../contracts";

/** The curriculum with this student's progress in it. Loaded once per request. */
export const loadCourse = cache(async () => {
  "use cache: private";
  keep();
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

/** Every day with study time, answers or finished lessons, for a little over a year. */
export const loadDays = cache(async () => {
  "use cache: private";
  keep();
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
export async function nextLesson() {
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
      points: totalPoints(chapters),
    };
  },
  getNextLesson: nextLesson,
};
