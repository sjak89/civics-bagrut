import "server-only";

import { z } from "zod";

import { requireSession } from "@/lib/auth/session";
import { keep, readNow } from "@/lib/kept";
import { unwrap } from "@/lib/supabase/result";
import { allTurns } from "@/server/oral-exam/state";
import type {
  OralExamDetails,
  OralExamEvaluation,
  OralExamListItem,
  OralExamMode,
  OralExamReport,
  OralExamSkill,
  OralExamStatus,
} from "@/types/domain";

import type { OralExamService } from "../contracts";

const MAX_EXAMS = 100;

const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds / 60));

export const oralExamService: OralExamService = {
  async getExams() {
    "use cache: private";
    keep();
    const { supabase } = await requireSession();
    const rows = unwrap(
      await supabase
        .from("oral_examinations")
        .select(
          "id, mode, status, started_at, elapsed_seconds, report:examination_reports(overall_score)",
        )
        .order("started_at", { ascending: false })
        .limit(MAX_EXAMS),
    );
    return rows.map((row): OralExamListItem => ({
      id: row.id,
      mode: row.mode as OralExamMode,
      status: row.status as OralExamStatus,
      startedAt: row.started_at,
      minutes: minutesOf(row.elapsed_seconds),
      score: [row.report].flat()[0]?.overall_score ?? null,
    }));
  },

  async getExam(id) {
    if (!z.uuid().safeParse(id).success) return null;
    await readNow();
    const { supabase } = await requireSession();
    const exam = unwrap(
      await supabase
        .from("oral_examinations")
        .select("*, report:examination_reports(*)")
        .eq("id", id)
        .maybeSingle(),
    );
    if (!exam) return null;
    const [questions, turns] = await Promise.all([
      supabase
        .from("examination_questions")
        .select(
          "position, prompt, topic, source, skill, helped, lesson:lessons(id, title, chapter_id), answer:examination_answers(transcript, evaluation)",
        )
        .eq("examination_id", id)
        .order("position")
        .then(unwrap),
      allTurns(supabase, id),
    ]);
    const stored = [exam.report].flat()[0] ?? null;
    const lessons =
      stored && stored.lesson_ids.length > 0
        ? unwrap(
            await supabase
              .from("lessons")
              .select("id, title, chapter_id")
              .in("id", stored.lesson_ids),
          )
        : [];
    const current = questions.at(-1)!;
    const mode = exam.mode as OralExamMode;
    const details: OralExamDetails = {
      id: exam.id,
      mode,
      status: exam.status as OralExamStatus,
      startedAt: exam.started_at,
      minutes: minutesOf(exam.elapsed_seconds),
      withHelp: exam.with_help,
      session:
        exam.status === "in_progress"
          ? {
              id: exam.id,
              mode,
              step: exam.step,
              position: current.position,
              prompt: current.prompt,
              source: current.source,
              withHelp: exam.with_help,
              elapsedSeconds: exam.elapsed_seconds,
              isFinished: exam.is_finished,
              turns,
            }
          : null,
      gradingError: exam.grading_error,
      report: stored && {
        score: stored.overall_score,
        categories: stored.category_scores as OralExamReport["categories"],
        summary: stored.summary,
        strengths: stored.strengths,
        weaknesses: stored.weaknesses,
        recommendations: stored.recommendations,
        practice: stored.practice,
        lessons: stored.lesson_ids.flatMap((lessonId) => {
          const lesson = lessons.find((row) => row.id === lessonId);
          return lesson
            ? [{ id: lesson.id, chapterId: lesson.chapter_id, title: lesson.title }]
            : [];
        }),
        questionCount: stored.question_count,
      },
      results: questions.flatMap((question) => {
        const answer = [question.answer].flat()[0] ?? null;
        const own = turns.filter((turn) => turn.position === question.position);
        // A question that the clock cut off was not graded and is not shown.
        if (!answer && question.skill !== "intro") return [];
        return {
          position: question.position,
          prompt: question.prompt,
          topic: question.topic,
          source: question.source,
          skill: question.skill as OralExamSkill,
          lesson: question.lesson && {
            id: question.lesson.id,
            chapterId: question.lesson.chapter_id,
            title: question.lesson.title,
          },
          helped: question.helped,
          answer:
            answer?.transcript ??
            own
              .filter((turn) => turn.role === "student")
              .map((turn) => turn.text)
              .join("\n"),
          turns: own,
          evaluation: (answer?.evaluation as unknown as OralExamEvaluation) ?? null,
        };
      }),
    };
    return details;
  },
};
