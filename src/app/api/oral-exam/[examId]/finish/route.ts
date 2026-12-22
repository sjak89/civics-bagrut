import { after } from "next/server";

import { finishSchema } from "@/features/oral-exam/schemas";
import { privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { gradeExam } from "@/server/oral-exam/grade";
import { realSeconds, requireExam, requireOpenExam, saveTurns } from "@/server/oral-exam/state";

export const maxDuration = 300;

/** Ends an examination, and starts the grading. Ending it twice does nothing more. */
export const POST = privateRoute<typeof finishSchema, { examId: string }>(
  finishSchema,
  async ({ input, params, supabase }) => {
    const db = createAdminClient();
    const { status } = await requireExam(supabase, params.examId);
    if (status !== "in_progress") return;
    const exam = await requireOpenExam(supabase, db, params.examId);
    await saveTurns(db, params.examId, input.turns);
    unwrap(
      await db
        .from("oral_examinations")
        .update({
          status: "grading",
          ended_at: new Date().toISOString(),
          elapsed_seconds: realSeconds(exam, input.elapsedSeconds),
        })
        .eq("id", params.examId)
        .eq("status", "in_progress"),
    );
    after(() => gradeExam(db, params.examId));
  },
);
