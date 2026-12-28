import "server-only";

import { z } from "zod";

import { ApiError } from "@/lib/api/route";
import type { getSession } from "@/lib/auth/session";
import type { AdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import type { OralExamMode, OralExamState, OralExamTurn } from "@/types/domain";

import { plannedQuestionSchema, type PlannedQuestion } from "./plan";
import { COVERAGE, type Asked, type Coverage } from "./steps";

type StudentClient = NonNullable<Awaited<ReturnType<typeof getSession>>>["supabase"];

const coverageSchema = z.record(z.string(), z.enum(COVERAGE));

export interface OpenExam {
  state: OralExamState;
  startedAt: string;
  asked: Asked[];
  plan: PlannedQuestion[];
}

/**
 * An examination of this student. It is read with their own client, so Row Level Security proves
 * that it is theirs. Do this before every change that is made with the admin client.
 */
export async function requireExam(supabase: StudentClient, examId: string) {
  const exam = z.uuid().safeParse(examId).success
    ? await supabase
        .from("oral_examinations")
        .select(
          "id, status, mode, step, elapsed_seconds, is_finished, with_help, started_at, grading_until, grading_error",
        )
        .eq("id", examId)
        .maybeSingle()
        .then(unwrap)
    : null;
  if (!exam) throw new ApiError(404, "not_found", "הבחינה לא נמצאה.");
  return exam;
}

/** An examination that is still going on, with what only the server may know. */
export async function requireOpenExam(
  supabase: StudentClient,
  db: AdminClient,
  examId: string,
): Promise<OpenExam> {
  const exam = await requireExam(supabase, examId);
  if (exam.status !== "in_progress") {
    throw new ApiError(409, "ended", "הבחינה הזאת כבר הסתיימה.");
  }
  const [questions, stored] = await Promise.all([
    supabase
      .from("examination_questions")
      .select("position, prompt, source, plan_number, follow_ups")
      .eq("examination_id", examId)
      .order("position")
      .then(unwrap),
    db
      .from("examination_plans")
      .select("questions, coverage")
      .eq("examination_id", examId)
      .single()
      .then(unwrap),
  ]);
  const coverage: Partial<Record<string, Coverage>> = coverageSchema.parse(stored.coverage);
  const current = questions.at(-1)!;
  return {
    state: {
      id: exam.id,
      mode: exam.mode as OralExamMode,
      step: exam.step,
      position: current.position,
      prompt: current.prompt,
      source: current.source,
      withHelp: exam.with_help,
      elapsedSeconds: exam.elapsed_seconds,
      isFinished: exam.is_finished,
    },
    startedAt: exam.started_at,
    asked: questions.map((question) => ({
      number: question.plan_number,
      coverage: coverage[question.position] ?? null,
      followUps: question.follow_ups,
    })),
    plan: z.array(plannedQuestionSchema).parse(stored.questions),
  };
}

export async function saveTurns(db: AdminClient, examId: string, turns: OralExamTurn[]) {
  if (turns.length === 0) return;
  unwrap(
    await db.rpc("save_oral_exam_turns", {
      p_examination_id: examId,
      p_turns: turns.map(({ atSeconds, ...turn }) => ({ ...turn, at: atSeconds })),
    }),
  );
}

const TURN_COLUMNS =
  "key, role, via, text, at_seconds, question:examination_questions!inner(position)";

interface TurnRow {
  key: string;
  role: string;
  via: string;
  text: string;
  at_seconds: number;
  question: { position: number };
}

export const toTurn = ({ at_seconds, question, ...turn }: TurnRow) =>
  ({ ...turn, position: question.position, atSeconds: at_seconds }) as OralExamTurn;

/** Everything that was said on one question, in order. */
export async function questionTurns(supabase: StudentClient, examId: string, position: number) {
  const rows = unwrap(
    await supabase
      .from("examination_turns")
      .select(TURN_COLUMNS)
      .eq("examination_id", examId)
      .eq("question.position", position)
      .order("number"),
  );
  return rows.map(toTurn);
}

/** All of a transcript, in order. */
export async function allTurns(client: StudentClient | AdminClient, examId: string) {
  const rows = unwrap(
    await client
      .from("examination_turns")
      .select(TURN_COLUMNS)
      .eq("examination_id", examId)
      .order("number"),
  );
  return rows.map(toTurn);
}

const RECENT_TURNS = 6;

/** What was said last, for an examiner that continues after a break. */
export async function recentTurns(supabase: StudentClient, examId: string) {
  return (await allTurns(supabase, examId)).slice(-RECENT_TURNS);
}

/** The browser keeps the clock, but it cannot claim more time than has passed. */
export function realSeconds(exam: OpenExam, claimed: number) {
  const passed = Math.ceil((Date.now() - Date.parse(exam.startedAt)) / 1000);
  return Math.max(exam.state.elapsedSeconds, Math.min(claimed, passed));
}
