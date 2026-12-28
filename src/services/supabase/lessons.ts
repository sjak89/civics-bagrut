import "server-only";

import { cache } from "react";

import { requireSession } from "@/lib/auth/session";
import { keep } from "@/lib/kept";
import { unwrap } from "@/lib/supabase/result";
import { factIdsOf } from "@/server/lessons/content";
import type {
  KnowledgeSource,
  LessonAnswer,
  LessonContent,
  LessonMark,
  LessonMarkKind,
  LessonQuestionKind,
} from "@/types/domain";

import type { LessonsService } from "../contracts";
import { loadCourse } from "./learning";
import { pageLabels, SOURCE_COLUMNS, toSource } from "./sources";

const MARK_COLUMNS = "id, lesson_id, kind, block_id, text";
/** Ids travel in the address of the query, so they are sent in groups. */
const IDS_PER_QUERY = 100;

const toMark = (row: { id: string; kind: string; block_id: string; text: string }): LessonMark => ({
  id: row.id,
  kind: row.kind as LessonMarkKind,
  blockId: row.block_id,
  text: row.text,
});

const loadLabels = cache(async () => {
  const { supabase } = await requireSession();
  return pageLabels(
    await supabase.from("document_pages").select("document_id, label").eq("number", 1).then(unwrap),
  );
});

/** The places in the student's documents behind the given facts. Deleted facts are left out. */
export async function loadSources(factIds: string[]): Promise<Record<string, KnowledgeSource>> {
  const { supabase } = await requireSession();
  const groups = Array.from({ length: Math.ceil(factIds.length / IDS_PER_QUERY) }, (_, index) =>
    factIds.slice(index * IDS_PER_QUERY, (index + 1) * IDS_PER_QUERY),
  );
  const [labels, ...rows] = await Promise.all([
    loadLabels(),
    ...groups.map((ids) =>
      supabase.from("document_facts").select(SOURCE_COLUMNS).in("id", ids).then(unwrap),
    ),
  ]);
  return Object.fromEntries(rows.flat().map((fact) => [fact.id, toSource(fact, labels)]));
}

const getLesson = cache<LessonsService["getLesson"]>(async (chapterId, lessonId) => {
  "use cache: private";
  keep();
  const { supabase, userId } = await requireSession();
  const [{ chapters }, state, stored, marks, questions, progress] = await Promise.all([
    loadCourse(),
    supabase
      .from("lesson_sources")
      .select("source_key, document_count")
      .eq("lesson_id", lessonId)
      .maybeSingle()
      .then(unwrap),
    supabase
      .from("lesson_contents")
      .select("status, content, source_key, last_error, written_at")
      .eq("lesson_id", lessonId)
      .maybeSingle()
      .then(unwrap),
    supabase
      .from("lesson_marks")
      .select(MARK_COLUMNS)
      .eq("lesson_id", lessonId)
      .order("created_at")
      .then(unwrap),
    supabase
      .from("lesson_questions")
      .select("id, block_id, kind, question, answer, fact_ids")
      .eq("lesson_id", lessonId)
      .order("created_at")
      .then(unwrap),
    supabase
      .from("learning_progress")
      .select("last_block")
      .eq("lesson_id", lessonId)
      .maybeSingle()
      .then(unwrap),
  ]);
  const chapter = chapters.find((item) => item.id === chapterId);
  const lesson = chapter?.lessons.find((item) => item.id === lessonId);
  if (!chapter || !lesson) return null;
  const content = (stored?.content ?? null) as unknown as LessonContent | null;
  const sources = await loadSources([
    ...new Set([
      ...(content ? factIdsOf(content) : []),
      ...questions.flatMap((question) => question.fact_ids),
    ]),
  ]);

  const course = chapters.flatMap((item) =>
    item.lessons.map((other) => ({ chapterId: item.id, lesson: other })),
  );
  const index = course.findIndex((item) => item.lesson.id === lessonId);
  const later = course.slice(index + 1);
  return {
    studentId: userId,
    lesson,
    chapter: { id: chapter.id, title: chapter.title },
    next: later.find((item) => item.lesson.state !== "no-material") ?? later[0] ?? null,
    content,
    writtenAt: stored?.written_at ?? null,
    isOutdated: content !== null && (state?.source_key ?? null) !== stored!.source_key,
    isWriting: stored?.status === "waiting" || stored?.status === "writing",
    error: stored?.status === "failed" ? stored.last_error : null,
    documentCount: state?.document_count ?? 0,
    sources,
    marks: marks.map(toMark),
    answers: questions.map((row): LessonAnswer => ({
      id: row.id,
      blockId: row.block_id,
      kind: row.kind as LessonQuestionKind,
      question: row.question,
      answer: row.answer,
      sources: row.fact_ids.flatMap((id) => sources[id] ?? []),
    })),
    lastBlockId: progress?.last_block ?? null,
  };
});

export const lessonsService: LessonsService = {
  getLesson,
  async getSaved() {
    "use cache: private";
    keep();
    const { supabase } = await requireSession();
    const [{ chapters }, rows] = await Promise.all([
      loadCourse(),
      supabase.from("lesson_marks").select(MARK_COLUMNS).order("created_at").then(unwrap),
    ]);
    return chapters.flatMap((chapter) =>
      chapter.lessons.flatMap((lesson) => {
        const marks = rows.filter((row) => row.lesson_id === lesson.id).map(toMark);
        return marks.length > 0
          ? [{ chapterId: chapter.id, lessonId: lesson.id, title: lesson.title, marks }]
          : [];
      }),
    );
  },
};
