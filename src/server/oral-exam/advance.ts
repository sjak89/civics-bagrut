import "server-only";

import { ApiError } from "@/lib/api/route";
import type { AdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import type { OralExamState } from "@/types/domain";

import type { PlannedQuestion } from "./plan";
import type { OpenExam } from "./state";
import { decide, type Coverage, type Decision } from "./steps";

/** Decides what comes after an answer, and saves it. */
export async function advance(
  db: AdminClient,
  exam: OpenExam,
  {
    coverage,
    elapsedSeconds,
    allowFollowUp = true,
  }: { coverage: Coverage; elapsedSeconds: number; allowFollowUp?: boolean },
): Promise<{ decision: Decision; state: OralExamState }> {
  const { state, plan } = exam;
  const asked = allowFollowUp
    ? exam.asked
    : exam.asked.map((question) => ({ ...question, followUps: Infinity }));
  const decision = decide({ mode: state.mode, plan, asked, coverage, elapsedSeconds });
  const next =
    decision.type === "ask" ? plan.find((question) => question.number === decision.number)! : null;
  const isFollowUp = decision.type === "clarify";
  const prompt = next && spokenPrompt(next);

  const moved = unwrap(
    await db.rpc("advance_oral_exam", {
      p_examination_id: state.id,
      p_step: state.step,
      p_elapsed: elapsedSeconds,
      // Null for a follow-up: the question stays open.
      p_coverage: (isFollowUp ? null : coverage) as string,
      p_question: next && toRow(next),
      p_finished: decision.type === "finish",
    }),
  );
  if (!moved) {
    throw new ApiError(409, "moved", "הבחינה כבר התקדמה, אולי בחלון אחר. צריך לרענן את העמוד.");
  }
  return {
    decision,
    state: {
      ...state,
      step: state.step + 1,
      elapsedSeconds,
      position: state.position + (next ? 1 : 0),
      prompt: prompt ?? state.prompt,
      source: next?.source ?? state.source,
      isFinished: decision.type === "finish",
    },
  };
}

/** What the student may see of a question while it is asked. */
export const toRow = (question: PlannedQuestion) => ({
  number: question.number,
  prompt: spokenPrompt(question),
  skill: question.skill,
  difficulty: question.difficulty,
  topic: question.topic,
  chapterId: question.chapterId,
  lessonId: question.lessonId,
  source: question.source,
});

/** A case is read aloud before its question. */
export const spokenPrompt = (question: { passage?: string | null; prompt: string }) =>
  question.passage ? `${question.passage}\n${question.prompt}` : question.prompt;
