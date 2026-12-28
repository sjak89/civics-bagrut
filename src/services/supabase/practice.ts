import "server-only";

import { z } from "zod";

import { requireSession } from "@/lib/auth/session";
import { keep, readNow } from "@/lib/kept";
import { unwrap } from "@/lib/supabase/result";
import { WEAK_BELOW } from "@/server/practice/rounds";
import {
  ANSWER_COLUMNS,
  CARD_COLUMNS,
  QUESTION_COLUMNS,
  solutionOf,
  toAnswer,
  toCard,
  toQuestion,
  type AnswerRow,
  type CardRow,
  type QuestionRow,
} from "@/server/practice/questions";
import { dueLabel } from "@/server/practice/schedule";
import type {
  KnowledgeSource,
  OpenGrade,
  PracticeFocus,
  PracticeMode,
  PracticeOverview,
  PracticeResult,
  PracticeStep,
  RecurringGap,
  RubricDimension,
} from "@/types/domain";

import type { PracticeService } from "../contracts";
import { loadCourse } from "./learning";
import { loadSources } from "./lessons";

/** How many past rounds the practice page lists. */
const ROUNDS_SHOWN = 6;
/** A topic has to be answered wrong this often to count as a recurring mistake. */
const RECURRING_WRONG = 2;
const RECURRING_SHOWN = 5;
/** How many open answers are looked at for what is often missing, and from how many on. */
const GAP_ANSWERS = 10;
const GAP_TIMES = 3;
/** A dimension at or below this is a gap in that answer. */
const GAP_BELOW = 50;
const GAP_DIMENSIONS: RubricDimension[] = [
  "accuracy",
  "understanding",
  "terminology",
  "application",
  "completeness",
  "relevance",
];

interface Item {
  question: QuestionRow | null;
  card: CardRow | null;
}

const placesOf = (sources: Record<string, KnowledgeSource>, ids: string[]) =>
  ids.flatMap((id) => sources[id] ?? []);

/** What the student sees after answering. Call it only for an answer that was saved. */
export async function toResult(item: Item, answer: AnswerRow): Promise<PracticeResult> {
  const ids = item.question?.fact_ids ?? item.card?.fact_ids ?? [];
  const [sources, due] = await Promise.all([
    loadSources(ids),
    item.card ? loadDue([item.card.id]) : null,
  ]);
  return buildResult(item, answer, sources, due ?? new Map());
}

function buildResult(
  { question, card }: Item,
  answer: AnswerRow,
  sources: Record<string, KnowledgeSource>,
  due: Map<string, string>,
): PracticeResult {
  return {
    status: answer.status as PracticeResult["status"],
    score: answer.score,
    isCorrect: answer.is_correct,
    solution: question
      ? solutionOf(question, answer)
      : { type: "flashcard", due: due.get(card!.id) ?? "" },
    sources: placesOf(sources, question?.fact_ids ?? card!.fact_ids),
  };
}

async function loadDue(cardIds: string[]) {
  if (cardIds.length === 0) return new Map<string, string>();
  const { supabase } = await requireSession();
  const rows = await supabase
    .from("flashcard_reviews")
    .select("flashcard_id, interval_days")
    .in("flashcard_id", cardIds)
    .then(unwrap);
  return new Map(
    rows.map((row) => [row.flashcard_id, dueLabel({ intervalDays: row.interval_days })]),
  );
}

const getRound: PracticeService["getRound"] = async (id) => {
  if (!z.uuid().safeParse(id).success) return null;
  await readNow();
  const { supabase } = await requireSession();
  const [session, items, answers] = await Promise.all([
    supabase
      .from("practice_sessions")
      .select("id, mode, focus, note")
      .eq("id", id)
      .maybeSingle()
      .then(unwrap),
    supabase
      .from("practice_session_items")
      .select(
        `position, question:practice_questions(${QUESTION_COLUMNS}), card:flashcards(${CARD_COLUMNS})`,
      )
      .eq("session_id", id)
      .order("position")
      .then(unwrap),
    supabase.from("student_answers").select(ANSWER_COLUMNS).eq("session_id", id).then(unwrap),
  ]);
  if (!session || items.length === 0) return null;

  const answerAt = new Map(answers.map((row) => [row.position, row as AnswerRow]));
  const answered = items.filter((item) => answerAt.has(item.position));
  const [sources, due] = await Promise.all([
    loadSources([
      ...new Set(answered.flatMap((item) => (item.question ?? item.card)?.fact_ids ?? [])),
    ]),
    loadDue(answered.flatMap((item) => item.card?.id ?? [])),
  ]);
  return {
    id: session.id,
    mode: session.mode as PracticeMode,
    focus: session.focus as PracticeFocus,
    note: session.note,
    steps: items.map((item): PracticeStep => {
      const question = item.question ? toQuestion(item.question) : toCard(item.card!);
      const row = answerAt.get(item.position);
      return {
        position: item.position,
        question,
        answer: row ? toAnswer(question.type, row) : null,
        result: row ? buildResult(item, row, sources, due) : null,
      };
    }),
  };
};

async function countCards() {
  const { supabase } = await requireSession();
  const now = new Date().toISOString();
  // The inner join leaves out cards whose material was deleted.
  const reviews = () =>
    supabase
      .from("flashcard_reviews")
      .select("due_at, card:flashcards!inner(id)", { count: "exact" })
      .eq("card.is_published", true);
  const [cards, reviewed, due, next] = await Promise.all([
    supabase
      .from("flashcards")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true),
    reviews().limit(1),
    reviews().lte("due_at", now).limit(1),
    reviews().gt("due_at", now).order("due_at").limit(1),
  ]);
  for (const { error } of [cards, reviewed, due, next]) {
    if (error) throw new Error(`Counting flashcards failed: ${error.message}`);
  }
  const total = cards.count ?? 0;
  return {
    total,
    due: due.count ?? 0,
    fresh: total - (reviewed.count ?? 0),
    nextDueAt: next.data?.[0]?.due_at ?? null,
  };
}

/** What several of the last open answers were missing. */
export function findGaps(grades: Pick<OpenGrade, "dimensions">[]): RecurringGap[] {
  return GAP_DIMENSIONS.flatMap((dimension) => {
    const values = grades.flatMap((grade) => grade.dimensions[dimension] ?? []);
    const times = values.filter((value) => value <= GAP_BELOW).length;
    if (times < GAP_TIMES || times * 2 < values.length) return [];
    const average = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
    return [{ dimension, times, answers: values.length, average }];
  }).sort((a, b) => a.average - b.average);
}

const getOverview = async (): Promise<PracticeOverview> => {
  "use cache: private";
  keep();
  const { supabase, userId } = await requireSession();
  const [{ chapters }, cards, mistakes, waiting, topics, open, rounds] = await Promise.all([
    loadCourse(),
    countCards(),
    supabase
      .from("question_results")
      .select("question_id, question:practice_questions!inner(id)", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("last_correct", false)
      .eq("question.is_published", true),
    supabase
      .from("student_answers")
      .select("id", { count: "exact", head: true })
      .eq("status", "waiting"),
    supabase
      .from("topic_results")
      .select("topic, chapter_id, wrong_answers, answers, recent_score")
      .eq("user_id", userId)
      .lt("recent_score", WEAK_BELOW)
      .order("wrong_answers", { ascending: false })
      .order("recent_score")
      .then(unwrap),
    supabase
      .from("student_answers")
      .select("feedback")
      .not("feedback", "is", null)
      .order("created_at", { ascending: false })
      .limit(GAP_ANSWERS)
      .then(unwrap),
    supabase
      .from("practice_sessions")
      .select(
        "id, mode, focus, created_at, answered_items, total_items, student_answers(score, question_id)",
      )
      .gt("answered_items", 0)
      .order("created_at", { ascending: false })
      .limit(ROUNDS_SHOWN)
      .then(unwrap),
  ]);
  for (const { error } of [mistakes, waiting]) {
    if (error) throw new Error(`Counting answers failed: ${error.message}`);
  }
  const titles = new Map(chapters.map((chapter) => [chapter.id, chapter.title]));
  const taught = chapters.map((chapter) => ({
    id: chapter.id,
    title: chapter.title,
    conceptCount: chapter.lessons.reduce((sum, lesson) => sum + lesson.conceptCount, 0),
    lessons: chapter.lessons
      .filter((lesson) => lesson.conceptCount > 0)
      .map(({ id, title }) => ({ id, title })),
  }));
  return {
    chapters: taught,
    hasMaterial: taught.some((chapter) => chapter.conceptCount > 0),
    cards,
    mistakes: mistakes.count ?? 0,
    weakTopics: topics.length,
    waiting: waiting.count ?? 0,
    recurring: topics
      .filter((row) => row.wrong_answers! >= RECURRING_WRONG && titles.has(row.chapter_id!))
      .slice(0, RECURRING_SHOWN)
      .map((row) => ({
        topic: row.topic!,
        chapterId: row.chapter_id!,
        chapterTitle: titles.get(row.chapter_id!)!,
        wrongAnswers: row.wrong_answers!,
        answers: row.answers!,
        recentScore: row.recent_score!,
      })),
    gaps: findGaps(open.map((row) => row.feedback as unknown as OpenGrade)),
    rounds: rounds.map((row) => {
      const scores = row.student_answers.flatMap((answer) =>
        answer.question_id && answer.score !== null ? [answer.score] : [],
      );
      return {
        id: row.id,
        mode: row.mode as PracticeMode,
        focus: row.focus as PracticeFocus,
        createdAt: row.created_at,
        answered: row.answered_items,
        total: row.total_items,
        score: scores.length
          ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
          : null,
      };
    }),
  };
};

export const practiceService: PracticeService = { getOverview, getRound };
