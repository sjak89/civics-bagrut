import { answerSchema } from "@/features/oral-exam/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { askAi, isAiConfigured } from "@/server/ai/client";
import { advance } from "@/server/oral-exam/advance";
import { readAnswer, writtenReply } from "@/server/oral-exam/examiner";
import { questionTurns, realSeconds, requireOpenExam, saveTurns } from "@/server/oral-exam/state";
import type { OralExamTurn } from "@/types/domain";

export const maxDuration = 60;

/** The clock is running, so an AI that is busy must not hold up the examination. */
const READ_MS = 20_000;

/** A typed answer: saves it, and returns what the examiner says next. */
export const POST = privateRoute<typeof answerSchema, { examId: string }>(
  answerSchema,
  async ({ input, params, supabase }) => {
    const db = createAdminClient();
    const exam = await requireOpenExam(supabase, db, params.examId);
    if (exam.state.isFinished) throw new ApiError(409, "ended", "כל השאלות כבר נשאלו.");
    if (exam.state.step !== input.step) {
      throw new ApiError(409, "moved", "הבחינה כבר התקדמה, אולי בחלון אחר. צריך לרענן את העמוד.");
    }
    const { position } = exam.state;
    const elapsedSeconds = realSeconds(exam, input.elapsedSeconds);
    const answer: OralExamTurn = {
      key: input.key,
      position,
      role: "student",
      via: "text",
      text: input.text,
      atSeconds: elapsedSeconds,
    };
    await saveTurns(db, params.examId, [...input.turns, answer]);

    const exchange = await questionTurns(supabase, params.examId, position);
    const read = isAiConfigured()
      ? await readAnswer(exam, exchange, askAi, AbortSignal.timeout(READ_MS)).catch((error) => {
          console.error("A typed answer was not read:", error);
          return null;
        })
      : null;

    const reply = (text: string, at: number): OralExamTurn => ({
      key: `${input.key}-reply`,
      position: at,
      role: "examiner",
      via: "text",
      text,
      atSeconds: elapsedSeconds,
    });
    if (read && !read.isAnswer) {
      const turn = reply(`קחו את הזמן. השאלה היא: ${exam.state.prompt}`, position);
      await saveTurns(db, params.examId, [turn]);
      return { state: exam.state, turns: [turn] };
    }
    // Without the AI the examination goes on to the next question. The grading comes later.
    const { decision, state } = await advance(db, exam, {
      coverage: read?.coverage ?? "partial",
      elapsedSeconds,
      allowFollowUp: read !== null,
    });
    const turn = reply(
      writtenReply(decision, state.prompt, read?.followUp ?? "", exam.state.step),
      state.position,
    );
    await saveTurns(db, params.examId, [turn]);
    return { state, turns: [turn] };
  },
);
