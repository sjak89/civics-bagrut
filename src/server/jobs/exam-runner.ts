import "server-only";

import type { Database, Json } from "@/lib/supabase/database.types";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unwrap } from "@/lib/supabase/result";
import { askAi, type AskAi } from "@/server/ai/client";
import { composeExam, type ExamDraft, type ExamLesson } from "@/server/exams/compose";
import { gradeExam, type ExamPaperQuestion, type GradingDraft } from "@/server/exams/grade";
import {
  analyzeExamStyle,
  createCopyCheck,
  looksLikeExam,
  styleNotes,
  type ExamStyle,
} from "@/server/exams/style";
import { IngestionError } from "@/server/ingestion/types";
import { loadQuestionSource } from "@/server/questions/source";
import type { QuestionCriterion } from "@/server/questions/types";
import type { ExamSettings } from "@/features/simulator/schemas";
import type { WrittenExamPart } from "@/types/domain";

type ExamRow = Database["public"]["Tables"]["written_exams"]["Row"];
type ExamUpdate = Omit<Database["public"]["Tables"]["written_exams"]["Update"], "id" | "user_id">;

/** Longer than one request to the AI may take. Extended after every answer. */
const LEASE_SECONDS = 240;
const REQUEST_TIMEOUT_MS = 200_000;
const MAX_ATTEMPTS = 5;
/** No new request to the AI starts later than this, so that it can end within 300 seconds. */
const EXAM_RUN_MS = 90_000;
const MAX_PARALLEL = 3;
/** Questions of earlier exams that a new one should not repeat. */
const MAX_AVOID = 40;
const MAX_STYLES = 4;

let running = 0;

/**
 * Writes and grades the waiting exams until none is left or the time is up. Safe to call at any
 * time and from several servers: the database gives each exam to one runner only.
 */
export async function runExamJobs(stopAt = Date.now() + EXAM_RUN_MS) {
  if (running >= MAX_PARALLEL) return;
  running++;
  try {
    const db = createAdminClient();
    const hasTime = () => Date.now() < stopAt;
    while (hasTime()) {
      const [exam] = unwrap(await db.rpc("claim_written_exam", { p_lease_seconds: LEASE_SECONDS }));
      if (!exam) break;
      await runExam(db, exam, hasTime);
    }
  } catch (error) {
    console.error("Working on exams stopped", error);
  } finally {
    running--;
  }
}

const ask: AskAi = (request) =>
  askAi({ ...request, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

async function runExam(db: AdminClient, exam: ExamRow, hasTime: () => boolean) {
  try {
    if (exam.attempts >= MAX_ATTEMPTS) {
      throw new IngestionError("העבודה נעצרה כמה פעמים באמצע. אפשר לנסות שוב.", "manual");
    }
    const finished =
      exam.status === "preparing"
        ? await prepare(db, exam, hasTime)
        : await grade(db, exam, hasTime);
    if (!finished) await release(db, exam, {});
  } catch (error) {
    await fail(db, exam, error);
  }
}

/** Saves what is done so far, and keeps the exam ours. */
const saver = (db: AdminClient, exam: ExamRow) => (draft: unknown) =>
  update(db, exam, {
    draft: draft as Json,
    // An answer arrived, so earlier failures no longer count.
    attempts: 0,
    last_error: null,
    lease_until: new Date(Date.now() + LEASE_SECONDS * 1000).toISOString(),
  });

/* ---------- Writing ---------- */

async function prepare(db: AdminClient, exam: ExamRow, hasTime: () => boolean) {
  const draft = exam.draft as unknown as ExamDraft;
  const { chapterIds } = exam.settings as unknown as ExamSettings;
  const official = await loadOfficialExams(db, exam.user_id);
  if (!hasTime()) return false;
  const [lessons, avoid] = await Promise.all([
    loadLessons(db, exam.user_id, chapterIds),
    db
      .from("written_exam_questions")
      .select("prompt, exam:written_exams!inner(created_at)")
      .eq("user_id", exam.user_id)
      .order("exam(created_at)", { ascending: false })
      .limit(MAX_AVOID)
      .then(unwrap),
  ]);
  const places = await composeExam({
    draft,
    parts: exam.parts as unknown as WrittenExamPart[],
    lessons,
    avoid: avoid.map((question) => question.prompt),
    style: styleNotes(official.styles),
    isCopied: createCopyCheck(official.texts),
    loadSource: (lessonIds) => loadQuestionSource(db, exam.user_id, { lessonIds }),
    save: saver(db, exam),
    canStart: hasTime,
    ask,
  });
  if (!places) return false;
  const questions = places.map(({ slot, question }) => ({
    part: slot.part,
    group: slot.group,
    type: question.type,
    points: slot.points,
    chapterId: question.chapterId,
    lessonId: question.lessonId,
    topic: question.topic,
    prompt: question.prompt,
    passage: question.passage ?? null,
    options: question.options ?? null,
    correctIndex: question.correctIndex ?? null,
    explanation: question.explanation ?? null,
    criteria: question.criteria,
    modelAnswer: question.modelAnswer ?? null,
    factIds: question.factIds,
  }));
  const saved = unwrap(
    await db.rpc("save_written_exam_questions", {
      p_exam_id: exam.id,
      p_lease_id: exam.lease_id!,
      p_questions: questions as unknown as Json,
    }),
  );
  if (!saved) throw new Error("Another runner took over this exam");
  return true;
}

async function loadLessons(
  db: AdminClient,
  userId: string,
  chapterIds: string[],
): Promise<ExamLesson[]> {
  const rows = await fetchAll((from, to) =>
    db
      .from("lesson_sources")
      .select("lesson_id, lesson:lessons!inner(chapter_id)")
      .eq("user_id", userId)
      .order("lesson_id")
      .range(from, to),
  );
  return rows
    .map((row) => ({ id: row.lesson_id!, chapterId: row.lesson.chapter_id }))
    .filter((lesson) => chapterIds.length === 0 || chapterIds.includes(lesson.chapterId));
}

/**
 * The official exams among the student's documents, and what was learned about their form.
 * A new document is studied once. Without it the exam is still written, only less similar.
 */
async function loadOfficialExams(db: AdminClient, userId: string) {
  const [documents, known] = await Promise.all([
    db
      .from("uploaded_documents")
      .select("id")
      .eq("user_id", userId)
      .in("status", ["completed", "needs_review"])
      .order("created_at", { ascending: false })
      .then(unwrap),
    db.from("exam_document_styles").select("document_id, style").eq("user_id", userId).then(unwrap),
  ]);
  const styles = new Map(
    known.map((row) => [row.document_id, row.style as unknown as ExamStyle | null]),
  );
  const pagesOf = async (documentId: string) =>
    unwrap(
      await db.from("document_pages").select("text").eq("document_id", documentId).order("number"),
    ).map((page) => page.text);

  const texts: string[] = [];
  for (const { id } of documents) {
    const style = styles.get(id);
    if (style === null) continue;
    const pages = await pagesOf(id);
    if (style) {
      texts.push(pages.join("\n"));
      continue;
    }
    try {
      const found = looksLikeExam(pages) ? await analyzeExamStyle(pages, ask) : null;
      const isExam = found !== null && found.kind !== "other";
      unwrap(
        await db.from("exam_document_styles").upsert({
          document_id: id,
          user_id: userId,
          style: (isExam ? found : null) as unknown as Json,
        }),
      );
      styles.set(id, isExam ? found : null);
      if (isExam) texts.push(pages.join("\n"));
    } catch (error) {
      // Studied again before the next exam.
      console.error("An uploaded exam was not studied", error);
      texts.push(pages.join("\n"));
    }
  }
  return {
    styles: documents.flatMap(({ id }) => styles.get(id) ?? []).slice(0, MAX_STYLES),
    texts,
  };
}

/* ---------- Grading ---------- */

async function grade(db: AdminClient, exam: ExamRow, hasTime: () => boolean) {
  const [rows, keys, answers] = await Promise.all([
    db
      .from("written_exam_questions")
      .select("*")
      .eq("exam_id", exam.id)
      .order("position")
      .then(unwrap),
    db.from("written_exam_keys").select("*").eq("exam_id", exam.id).then(unwrap),
    db
      .from("written_exam_answers")
      .select("question_id, answer_text, selected_index")
      .eq("exam_id", exam.id)
      .then(unwrap),
  ]);
  const keyOf = new Map(keys.map((key) => [key.question_id, key]));
  const answerOf = new Map(answers.map((answer) => [answer.question_id, answer]));
  const questions = rows.map((row): ExamPaperQuestion => {
    const key = keyOf.get(row.id)!;
    const answer = answerOf.get(row.id)!;
    return {
      id: row.id,
      number: row.position + 1,
      part: row.part,
      group: row.part_group,
      type: row.type as ExamPaperQuestion["type"],
      points: row.points,
      topic: row.topic,
      prompt: row.prompt,
      passage: row.passage,
      options: row.options ?? [],
      answer: { text: answer.answer_text, selected: answer.selected_index },
      correctIndex: key.correct_index,
      criteria: key.criteria as unknown as QuestionCriterion[],
      modelAnswer: key.model_answer,
      factIds: key.fact_ids,
    };
  });
  const result = await gradeExam({
    parts: exam.parts as unknown as WrittenExamPart[],
    questions,
    draft: exam.draft as unknown as GradingDraft | null,
    loadStatements: async (factIds) =>
      factIds.length === 0
        ? []
        : unwrap(
            await db
              .from("document_facts")
              .select("id, statement, quote")
              .eq("user_id", exam.user_id)
              .in("id", factIds),
          ).map((fact) => ({ text: fact.statement, quotes: [fact.quote], factIds: [fact.id] })),
    save: saver(db, exam),
    canStart: hasTime,
    ask,
  });
  if (!result) return false;
  const saved = unwrap(
    await db.rpc("save_written_exam_grades", {
      p_exam_id: exam.id,
      p_lease_id: exam.lease_id!,
      p_grade: result.grade,
      p_answers: result.answers as unknown as Json,
    }),
  );
  if (!saved) throw new Error("Another runner took over this exam");
  return true;
}

/* ---------- The state of the work ---------- */

async function update(db: AdminClient, exam: ExamRow, values: ExamUpdate) {
  const rows = unwrap(
    await db
      .from("written_exams")
      .update(values)
      .eq("id", exam.id)
      .eq("lease_id", exam.lease_id!)
      .select("id"),
  );
  if (rows.length === 0) throw new Error("Another runner took over this exam");
}

const release = (db: AdminClient, exam: ExamRow, values: ExamUpdate) =>
  update(db, exam, { ...values, lease_id: null, lease_until: null });

async function fail(db: AdminClient, exam: ExamRow, error: unknown) {
  const known =
    error instanceof IngestionError
      ? error
      : new IngestionError("משהו השתבש אצלנו. אפשר לנסות שוב.", "auto", { cause: error });
  console.error(`Exam ${exam.id} failed:`, known.message, known.cause ?? "");
  // `exam` may be older than the last saved part, which set the attempts back to zero.
  const { attempts } = unwrap(
    await db.from("written_exams").select("attempts").eq("id", exam.id).single(),
  );
  // Waiting for a quota or an overloaded model is not a failed attempt.
  const isWaiting = known.reason === "quota" || known.reason === "busy";
  const next = isWaiting ? attempts : attempts + 1;
  const again = known.retry === "auto" && next < MAX_ATTEMPTS;
  // 5 seconds, then 15, 45 and 135: a student is waiting.
  const delay = known.retryAfterMs ?? 5000 * 3 ** Math.max(0, next - 1);
  await release(db, exam, {
    is_stopped: !again,
    attempts: next,
    last_error: known.message,
    // Another try may choose other lessons, so what has too few good questions starts over.
    ...(!again && exam.status === "preparing" && { draft: restarted(exam) }),
    next_attempt_at: new Date(Date.now() + (again ? delay : 0)).toISOString(),
  }).catch((lost) => console.error("The failure of an exam was not saved", lost));
}

const restarted = (exam: ExamRow) =>
  ({ slots: (exam.draft as unknown as ExamDraft).slots }) as unknown as Json;
