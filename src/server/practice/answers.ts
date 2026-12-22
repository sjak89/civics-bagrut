import "server-only";

import { ApiError } from "@/lib/api/route";
import type { getSession } from "@/lib/auth/session";
import type { AdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { unwrap } from "@/lib/supabase/result";
import { toApiError } from "@/server/ai/api-error";
import { isAiConfigured, type AskAi } from "@/server/ai/client";
import { gradeAnswers } from "@/server/questions/grade";
import type { AnswerToGrade } from "@/server/questions/types";
import type { CardRating, PracticeAnswer } from "@/types/domain";

import { gradeBlank, gradeMatches } from "./closed";
import {
  ANSWER_COLUMNS,
  CARD_COLUMNS,
  pairsOf,
  QUESTION_COLUMNS,
  rubricOf,
  type AnswerRow,
  type CardRow,
  type QuestionRow,
} from "./questions";
import { scheduleCard, type CardState } from "./schedule";

type StudentClient = NonNullable<Awaited<ReturnType<typeof getSession>>>["supabase"];

/** An open answer with this score counts as a success, and leaves the list of mistakes. */
export const PASS_SCORE = 70;
/** Keeps one student from using up the shared daily quota of the AI service. */
const GRADINGS_PER_DAY = 60;
const GRADING_TIMEOUT_MS = 80_000;
/** One request grades this many answers that were waiting. */
const WAITING_PER_REQUEST = 5;

const ITEM_COLUMNS = `position, question:practice_questions(${QUESTION_COLUMNS}), card:flashcards(${CARD_COLUMNS})`;

interface Item {
  position: number;
  question: QuestionRow | null;
  card: CardRow | null;
}

/**
 * Saves the answer to one place of a round and grades it. An answer that is sent again, for
 * example after a lost connection, is not counted twice. An open answer is saved before the AI
 * grades it, so it is never lost: when the AI fails it waits, and sending it again grades it.
 */
export async function answerItem({
  supabase,
  db,
  userId,
  sessionId,
  position,
  answer,
  ask,
}: {
  supabase: StudentClient;
  db: AdminClient;
  userId: string;
  sessionId: string;
  position: number;
  answer: PracticeAnswer;
  ask: AskAi;
}): Promise<{ item: Item; answer: AnswerRow; gradingError: string | null }> {
  // Read with the student's own client, which proves that the round is theirs.
  const [item, saved] = await Promise.all([
    supabase
      .from("practice_session_items")
      .select(ITEM_COLUMNS)
      .eq("session_id", sessionId)
      .eq("position", position)
      .maybeSingle()
      .then(unwrap) as Promise<Item | null>,
    readAnswer(supabase, sessionId, position),
  ]);
  if (!item) throw new ApiError(404, "not_found", "השאלה לא נמצאה. אולי החומר שלה נמחק.");
  let row = saved;
  if (!row) {
    const { error } = await db.from("student_answers").insert({
      user_id: userId,
      session_id: sessionId,
      position,
      question_id: item.question?.id ?? null,
      flashcard_id: item.card?.id ?? null,
      ...gradeNow(item, answer),
    });
    // 23505: the same answer arrived twice at once, and the other request saved it.
    if (error && error.code !== "23505") throw error;
    row = (await readAnswer(supabase, sessionId, position))!;
  }
  if (item.card) await reviewCard(db, userId, item.card.id, row);
  if (row.status === "graded") return { item, answer: row, gradingError: null };

  try {
    await gradeWaiting(db, userId, ask, [row.id]);
  } catch (error) {
    const failure = error instanceof ApiError ? error : toApiError(error, "Grading an answer");
    return { item, answer: row, gradingError: failure.message };
  }
  return { item, answer: (await readAnswer(supabase, sessionId, position))!, gradingError: null };
}

const readAnswer = async (supabase: StudentClient, sessionId: string, position: number) =>
  unwrap(
    await supabase
      .from("student_answers")
      .select(ANSWER_COLUMNS)
      .eq("session_id", sessionId)
      .eq("position", position)
      .maybeSingle(),
  ) as AnswerRow | null;

/** Everything except open answers has one right solution, which is checked here. */
export function gradeNow(
  { question, card }: Pick<Item, "question" | "card">,
  answer: PracticeAnswer,
) {
  const invalid = () => new ApiError(400, "invalid_answer", "התשובה לא מתאימה לשאלה.");
  const graded = (score: number, isCorrect: boolean) => ({
    status: "graded",
    score,
    is_correct: isCorrect,
    graded_at: new Date().toISOString(),
  });
  if (card) {
    if (answer.type !== "flashcard") throw invalid();
    const score = { known: 100, almost: 50, unknown: 0 }[answer.rating];
    return { rating: answer.rating, ...graded(score, answer.rating === "known") };
  }
  if (!question || answer.type !== question.question_type) throw invalid();
  switch (answer.type) {
    case "multiple-choice": {
      if (answer.selectedIndex >= question.options!.length) throw invalid();
      const isCorrect = answer.selectedIndex === question.correct_index;
      return { selected_index: answer.selectedIndex, ...graded(isCorrect ? 100 : 0, isCorrect) };
    }
    case "fill-blank": {
      const { isCorrect } = gradeBlank(question.answers!, answer.text);
      return { answer_text: answer.text, ...graded(isCorrect ? 100 : 0, isCorrect) };
    }
    case "matching": {
      const pairs = pairsOf(question);
      const { matches } = answer;
      const isWhole = matches.length === pairs.length && new Set(matches).size === pairs.length;
      if (!isWhole || matches.some((place) => place >= pairs.length)) throw invalid();
      const { score, isCorrect } = gradeMatches(pairs, matches);
      return { matches, ...graded(score, isCorrect) };
    }
    case "open":
      return { answer_text: answer.text, status: "waiting", score: null, is_correct: null };
    default:
      throw invalid();
  }
}

/** Schedules the card, unless that was already done for this answer. */
async function reviewCard(db: AdminClient, userId: string, cardId: string, answer: AnswerRow) {
  const rating = answer.rating as CardRating;
  const [before, profile] = await Promise.all([
    db
      .from("flashcard_reviews")
      .select("streak, reviews, lapses, ease, interval_days, due_at, reviewed_at")
      .eq("user_id", userId)
      .eq("flashcard_id", cardId)
      .maybeSingle()
      .then(unwrap),
    db.from("profiles").select("exam_date").eq("user_id", userId).single().then(unwrap),
  ]);
  const now = new Date(answer.created_at);
  if (before && new Date(before.reviewed_at) >= now) return;
  const state: CardState | null = before && {
    ...before,
    intervalDays: before.interval_days,
    dueAt: new Date(before.due_at),
  };
  const next = scheduleCard(state, rating, now, profile.exam_date ?? "");
  unwrap(
    await db.from("flashcard_reviews").upsert({
      user_id: userId,
      flashcard_id: cardId,
      last_rating: rating,
      streak: next.streak,
      reviews: next.reviews,
      lapses: next.lapses,
      ease: next.ease,
      interval_days: next.intervalDays,
      due_at: next.dueAt.toISOString(),
      reviewed_at: now.toISOString(),
    }),
  );
}

/* ---------- Open answers ---------- */

/**
 * Grades open answers that are waiting, several in one request. Without `ids` it takes the
 * oldest ones. Returns how many were graded.
 */
export async function gradeWaiting(db: AdminClient, userId: string, ask: AskAi, ids?: string[]) {
  if (!isAiConfigured()) {
    throw new ApiError(503, "ai_off", "בדיקת התשובות לא זמינה: שירות ה־AI לא מוגדר בשרת.");
  }
  const query = db
    .from("student_answers")
    .select(`id, answer_text, question:practice_questions(${QUESTION_COLUMNS})`)
    .eq("user_id", userId)
    .eq("status", "waiting")
    .order("created_at")
    .limit(WAITING_PER_REQUEST);
  const rows = unwrap(await (ids ? query.in("id", ids) : query)).flatMap((row) =>
    row.question ? [{ ...row, question: row.question as QuestionRow }] : [],
  );
  if (rows.length === 0) return 0;

  const allowed = unwrap(
    await db.rpc("count_ai_use", {
      p_user_id: userId,
      p_kind: "grading",
      p_limit: GRADINGS_PER_DAY,
    }),
  );
  if (!allowed) {
    throw new ApiError(429, "daily_limit", "הגעת למספר הבדיקות היומי. התשובה תיבדק מחר.");
  }

  const statements = await loadStatements(
    db,
    userId,
    rows.flatMap((row) => row.question.fact_ids),
  );
  const items = rows.map((row): AnswerToGrade => ({
    id: row.id,
    prompt: row.question.prompt,
    passage: row.question.passage,
    criteria: rubricOf(row.question),
    modelAnswer: row.question.model_answer!,
    statements: row.question.fact_ids.flatMap((id) => statements.get(id) ?? []),
    answer: row.answer_text ?? "",
  }));
  const grades = await gradeAnswers(items, ask, {
    signal: AbortSignal.timeout(GRADING_TIMEOUT_MS),
  });
  await Promise.all(
    grades.map(async ({ id, extra, ...grade }) => {
      void extra;
      unwrap(
        await db
          .from("student_answers")
          .update({
            status: "graded",
            score: grade.score,
            is_correct: grade.score >= PASS_SCORE,
            feedback: grade as unknown as Json,
            graded_at: new Date().toISOString(),
          })
          .eq("id", id)
          // Two requests may grade the same answer. The first grade stays.
          .eq("status", "waiting"),
      );
    }),
  );
  return grades.length;
}

async function loadStatements(db: AdminClient, userId: string, factIds: string[]) {
  if (factIds.length === 0) return new Map<string, AnswerToGrade["statements"][number]>();
  const facts = unwrap(
    await db
      .from("document_facts")
      .select("id, statement, quote")
      .eq("user_id", userId)
      .in("id", [...new Set(factIds)].slice(0, 100)),
  );
  return new Map(
    facts.map((fact) => [
      fact.id,
      { text: fact.statement, quotes: [fact.quote], factIds: [fact.id] },
    ]),
  );
}
