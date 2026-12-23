import { ApiError, privateRoute } from "@/lib/api/route";
import { practiceAnswerSchema } from "@/features/practice/answer-schema";

/**
 * Saves one answer, and opens the session with the first one. Sending the same answer
 * twice is harmless, so the browser can retry. The database grades the answer.
 */
export const POST = privateRoute(practiceAnswerSchema, async ({ input, supabase, userId }) => {
  const session = await supabase
    .from("practice_sessions")
    .upsert(
      { id: input.sessionId, user_id: userId, mode: input.mode, total_items: input.totalItems },
      { onConflict: "id", ignoreDuplicates: true },
    );
  if (session.error) throw session.error;

  const { answer } = input;
  const { error } = await supabase.from("student_answers").insert({
    user_id: userId,
    session_id: input.sessionId,
    position: input.position,
    ...(answer.type === "flashcard"
      ? { flashcard_id: answer.flashcardId, known: answer.known }
      : answer.type === "open"
        ? {
            question_id: answer.questionId,
            answer_text: answer.answerText,
            met_criteria: answer.metCriteria,
          }
        : { question_id: answer.questionId, selected_index: answer.selectedIndex }),
  });
  if (!error || error.code === "23505") return;
  if (error.code === "23503") throw new ApiError(404, "not_found", "השאלה לא נמצאה.");
  if (error.code === "23514") throw new ApiError(400, "invalid_answer", "התשובה לא תקינה.");
  throw error;
});
