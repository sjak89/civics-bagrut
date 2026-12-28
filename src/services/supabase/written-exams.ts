import "server-only";

import { cache } from "react";

import { requireSession } from "@/lib/auth/session";
import { keep, readNow } from "@/lib/kept";
import { unwrap } from "@/lib/supabase/result";
import { isAnswered, reviewTopics } from "@/server/exams/score";
import type {
  GradedExamQuestion,
  WrittenExam,
  WrittenExamAnswer,
  WrittenExamFeedback,
  WrittenExamPart,
  WrittenExamQuestion,
  WrittenExamStatus,
  WrittenExamSummary,
} from "@/types/domain";

import type { WrittenExamsService } from "../contracts";
import { loadCourse } from "./learning";
import { loadSources } from "./lessons";

const SUMMARY_COLUMNS =
  "id, title, status, created_at, submitted_at, started_at, duration_minutes, deadline_at, grade, is_stopped, last_error";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const toSummary = (row: {
  id: string;
  title: string;
  status: string;
  created_at: string;
  submitted_at: string | null;
  duration_minutes: number | null;
  deadline_at: string | null;
  grade: number | null;
  is_stopped: boolean;
  last_error: string | null;
}): WrittenExamSummary => ({
  id: row.id,
  title: row.title,
  status: row.status as WrittenExamStatus,
  createdAt: row.created_at,
  submittedAt: row.submitted_at,
  durationMinutes: row.duration_minutes,
  deadlineAt: row.deadline_at,
  grade: row.grade,
  isStopped: row.is_stopped,
  error: row.last_error,
});

/** Hands in what is overdue, once per request, so that no page shows a clock below zero. */
const closeExpired = cache(async () => {
  const { supabase } = await requireSession();
  unwrap(await supabase.rpc("close_expired_exams"));
});

const loadExam = cache(async (id: string) => {
  if (!UUID.test(id)) return null;
  await readNow();
  const { supabase } = await requireSession();
  await closeExpired();
  const row = unwrap(
    await supabase
      .from("written_exams")
      .select(`${SUMMARY_COLUMNS}, parts`)
      .eq("id", id)
      .maybeSingle(),
  );
  if (!row) return null;
  const [questions, answers] = await Promise.all([
    supabase
      .from("written_exam_questions")
      .select("*")
      .eq("exam_id", id)
      .order("position")
      .then(unwrap),
    supabase.from("written_exam_answers").select("*").eq("exam_id", id).then(unwrap),
  ]);
  return { row, questions, answers };
});

type LoadedExam = NonNullable<Awaited<ReturnType<typeof loadExam>>>;

const toQuestion = (row: LoadedExam["questions"][number]): WrittenExamQuestion => ({
  id: row.id,
  number: row.position + 1,
  part: row.part,
  group: row.part_group,
  type: row.type as WrittenExamQuestion["type"],
  points: row.points,
  topic: row.topic,
  prompt: row.prompt,
  passage: row.passage,
  options: row.options ?? [],
});

const toAnswer = (row: LoadedExam["answers"][number]): WrittenExamAnswer => ({
  text: row.answer_text,
  selected: row.selected_index,
  isFlagged: row.is_flagged,
});

export const writtenExamsService: WrittenExamsService = {
  async getExams() {
    "use cache: private";
    keep();
    const { supabase } = await requireSession();
    await closeExpired();
    const rows = await supabase
      .from("written_exams")
      .select(SUMMARY_COLUMNS)
      .order("created_at", { ascending: false })
      .then(unwrap);
    return rows.map(toSummary);
  },

  async getExam(id) {
    const loaded = await loadExam(id);
    if (!loaded) return null;
    return {
      ...toSummary(loaded.row),
      parts: loaded.row.parts as unknown as WrittenExamPart[],
      questions: loaded.questions.map(toQuestion),
      answers: Object.fromEntries(loaded.answers.map((row) => [row.question_id, toAnswer(row)])),
    } satisfies WrittenExam;
  },

  async getReport(id) {
    const loaded = await loadExam(id);
    if (loaded?.row.status !== "graded") return null;
    const { supabase } = await requireSession();
    const [keys, { chapters }] = await Promise.all([
      supabase.from("written_exam_keys").select("*").eq("exam_id", id).then(unwrap),
      loadCourse(),
    ]);
    const sources = await loadSources([...new Set(keys.flatMap((key) => key.fact_ids))]);
    const lessons = new Map(
      chapters.flatMap((chapter) =>
        chapter.lessons.map((lesson) => [
          lesson.id,
          { id: lesson.id, chapterId: chapter.id, title: lesson.title },
        ]),
      ),
    );
    const keyOf = new Map(keys.map((key) => [key.question_id, key]));
    const answerOf = new Map(loaded.answers.map((answer) => [answer.question_id, answer]));

    const questions = loaded.questions.map((row) => {
      const key = keyOf.get(row.id);
      const stored = answerOf.get(row.id)!;
      const answer = toAnswer(stored);
      const graded: GradedExamQuestion = {
        ...toQuestion(row),
        answer,
        isAnswered: isAnswered(answer),
        isCounted: stored.is_counted ?? false,
        score: Number(stored.score ?? 0),
        feedback: stored.feedback as unknown as WrittenExamFeedback | null,
        correctIndex: key?.correct_index ?? null,
        explanation: key?.explanation ?? null,
        modelAnswer: key?.model_answer ?? null,
        sources: (key?.fact_ids ?? []).flatMap((factId) => sources[factId] ?? []),
      };
      return { graded, lesson: (row.lesson_id && lessons.get(row.lesson_id)) || null };
    });
    const { started_at, submitted_at, parts } = loaded.row;
    return {
      exam: toSummary(loaded.row),
      parts: (parts as unknown as WrittenExamPart[]).map((part, index) => ({
        ...part,
        score: questions
          .filter(({ graded }) => graded.part === index && graded.isCounted)
          .reduce((sum, { graded }) => sum + graded.score, 0),
      })),
      questions: questions.map(({ graded }) => graded),
      review: reviewTopics(questions.map(({ graded, lesson }) => ({ ...graded, lesson }))),
      minutesUsed: Math.max(
        1,
        Math.round((Date.parse(submitted_at!) - Date.parse(started_at!)) / 60_000),
      ),
    };
  },

  async getChapters() {
    const { chapters } = await loadCourse();
    return chapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      hasMaterial: chapter.lessons.some((lesson) => lesson.conceptCount > 0),
    }));
  },
};
