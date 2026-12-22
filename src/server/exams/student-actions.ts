import "server-only";

import { after } from "next/server";

import { ApiError } from "@/lib/api/route";
import type { getSession } from "@/lib/auth/session";
import { unwrap } from "@/lib/supabase/result";
import { runExamJobs } from "@/server/jobs/exam-runner";
import type { WrittenExamStatus } from "@/types/domain";

type StudentClient = NonNullable<Awaited<ReturnType<typeof getSession>>>["supabase"];

export interface ExamState {
  status: WrittenExamStatus;
  isStopped: boolean;
  error: string | null;
  now: string;
}

/** The state of the student's own exam. Also continues work that stopped in the middle. */
export async function followExam(supabase: StudentClient, examId: string): Promise<ExamState> {
  if (!/^[0-9a-f-]{36}$/i.test(examId)) throw notFound();
  unwrap(await supabase.rpc("close_expired_exams"));
  const exam = unwrap(
    await supabase
      .from("written_exams")
      .select("status, is_stopped, last_error, next_attempt_at, lease_until")
      .eq("id", examId)
      .maybeSingle(),
  );
  if (!exam) throw notFound();
  const isOpen = (exam.status === "preparing" || exam.status === "grading") && !exam.is_stopped;
  const now = Date.now();
  if (
    isOpen &&
    Date.parse(exam.next_attempt_at) <= now &&
    (!exam.lease_until || Date.parse(exam.lease_until) < now)
  ) {
    after(() => runExamJobs());
  }
  return {
    status: exam.status as WrittenExamStatus,
    isStopped: exam.is_stopped,
    error: exam.last_error,
    /** Lets the browser show the time that is really left, also when its own clock is wrong. */
    now: new Date(now).toISOString(),
  };
}

export const notFound = () => new ApiError(404, "not_found", "הבחינה לא נמצאה.");

/** The database raises P0002 for an exam that does not belong to the student. */
export function unwrapExam<T>(result: {
  data: T;
  error: { message: string; code?: string } | null;
}) {
  if (result.error?.code === "P0002" || result.error?.code === "22P02") throw notFound();
  return unwrap(result);
}
