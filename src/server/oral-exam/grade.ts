import "server-only";

import { z } from "zod";

import type { AdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { unwrap } from "@/lib/supabase/result";
import { askAi } from "@/server/ai/client";
import { IngestionError } from "@/server/ingestion/types";

import { plannedQuestionSchema } from "./plan";
import {
  computeScores,
  gradeQuestions,
  studentWords,
  weakLessons,
  writeReport,
  type AnsweredQuestion,
} from "./report";
import { allTurns } from "./state";

/** Within the 300 seconds that a request of the server may take. */
const GRADING_MS = 240_000;
const LEASE_SECONDS = 270;
const RETRY_MS = 60_000;
/** A wrong key does not repair itself within a minute. */
const MANUAL_RETRY_MS = 10 * 60_000;

/**
 * Grades an examination that has ended, and writes its report. Safe to call at any time: only
 * one request at a time gets the work, and a finished examination is not graded again.
 */
export async function gradeExam(db: AdminClient, examId: string) {
  try {
    const mine = unwrap(
      await db.rpc("claim_oral_exam_grading", {
        p_examination_id: examId,
        p_lease_seconds: LEASE_SECONDS,
      }),
    );
    if (!mine) return;
    await grade(db, examId);
  } catch (error) {
    console.error("The grading of an examination failed:", error);
    const known = error instanceof IngestionError ? error : null;
    const waitMs = known?.retryAfterMs ?? (known?.retry === "manual" ? MANUAL_RETRY_MS : RETRY_MS);
    const { error: notSaved } = await db
      .from("oral_examinations")
      .update({
        grading_until: new Date(Date.now() + Math.max(waitMs, 10_000)).toISOString(),
        grading_error:
          known?.reason === "quota"
            ? "המכסה החינמית של ה־AI מלאה כרגע. הבחינה שמורה, והציון יחושב כשהמכסה תתחדש."
            : "הבדיקה לא הצליחה הפעם. הבחינה שמורה, וננסה שוב עוד רגע.",
      })
      .eq("id", examId)
      .eq("status", "grading");
    if (notSaved) console.error(notSaved);
  }
}

async function grade(db: AdminClient, examId: string) {
  const [questions, stored, turns] = await Promise.all([
    db
      .from("examination_questions")
      .select("id, position, plan_number")
      .eq("examination_id", examId)
      .order("position")
      .then(unwrap),
    db
      .from("examination_plans")
      .select("questions")
      .eq("examination_id", examId)
      .single()
      .then(unwrap),
    allTurns(db, examId),
  ]);
  const plan = z.array(plannedQuestionSchema).parse(stored.questions);
  const asked = questions.flatMap((row): AnsweredQuestion[] => {
    const question = plan.find((item) => item.number === row.plan_number);
    const own = turns.filter((turn) => turn.position === row.position);
    // The examination may end just after a question, before there was time to answer it.
    const isCutOff = row === questions.at(-1) && !studentWords(own);
    return question && !isCutOff ? [{ id: row.id, question, turns: own }] : [];
  });
  if (!asked.some((entry) => studentWords(entry.turns))) {
    unwrap(
      await db
        .from("oral_examinations")
        .update({ status: "abandoned", grading_until: null })
        .eq("id", examId)
        .eq("status", "grading"),
    );
    return;
  }

  const signal = AbortSignal.timeout(GRADING_MS);
  const graded = await gradeQuestions(asked, askAi, signal);
  const scores = computeScores(graded);
  const texts = await writeReport(graded, scores, askAi, signal);
  unwrap(
    await db.rpc("save_oral_exam_report", {
      p_examination_id: examId,
      p_answers: graded.map((entry) => ({
        question_id: entry.id,
        transcript: entry.transcript,
        score: entry.grade.score,
        evaluation: entry.evaluation,
      })) as unknown as Json,
      p_report: {
        overall_score: scores.overall,
        category_scores: scores.categories,
        ...texts,
        lesson_ids: weakLessons(graded),
        question_count: graded.length,
      },
    }),
  );
}
