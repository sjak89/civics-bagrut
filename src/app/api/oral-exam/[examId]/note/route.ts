import { noteSchema } from "@/features/oral-exam/schemas";
import { privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { advance } from "@/server/oral-exam/advance";
import { toolResult } from "@/server/oral-exam/examiner";
import { realSeconds, requireOpenExam, saveTurns } from "@/server/oral-exam/state";
import { COVERAGE, type Coverage } from "@/server/oral-exam/steps";

/** The live examiner heard an answer and asks what to do next. */
export const POST = privateRoute<typeof noteSchema, { examId: string }>(
  noteSchema,
  async ({ input, params, supabase }) => {
    const db = createAdminClient();
    const exam = await requireOpenExam(supabase, db, params.examId);
    await saveTurns(db, params.examId, input.turns);
    // Asked again after everything was done, or after an answer got lost on the way.
    if (exam.state.isFinished || exam.state.step !== input.step) {
      const number = exam.asked.at(-1)!.number;
      return {
        state: exam.state,
        result: toolResult(
          exam.state.isFinished || number === null ? { type: "finish" } : { type: "ask", number },
          exam.plan,
        ),
      };
    }
    const { decision, state } = await advance(db, exam, {
      coverage: COVERAGE.find((value) => value === input.coverage) ?? ("partial" as Coverage),
      elapsedSeconds: realSeconds(exam, input.elapsedSeconds),
    });
    return { state, result: toolResult(decision, exam.plan) };
  },
);
