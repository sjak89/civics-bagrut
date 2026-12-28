import "server-only";

import { env } from "@/lib/env";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { askAi, isAiConfigured } from "@/server/ai/client";
import { askForMaterial } from "@/server/daily-limit";
import { IngestionError } from "@/server/ingestion/types";
import { prepareSearch } from "@/server/tutor/prepare-search";

import { runExamJobs } from "./exam-runner";
import { LESSON_RUN_MS, refreshLessons, runLessonJobs } from "./lesson-runner";
import { mergeWaitingConcepts, processDocument, type Job } from "./process-document";

const LEASE_SECONDS = 120;
const HEARTBEAT_MS = 30_000;
const MAX_ATTEMPTS = 5;
/** After this, a document is shown as waiting and not as being processed. */
const LONG_WAIT_MS = 10 * 60_000;
/** New work stops this early, so that requests to the AI can finish within the time limit. */
const RUN_MS = 200_000;
/**
 * How long after the start the tutor's search may still be prepared. A whole book takes some
 * minutes on the free tier. What is left is done when the tutor is asked.
 */
const INDEX_RUN_MS = 270_000;
/** How many documents one server process works on at the same time. */
const MAX_PARALLEL = 2;

let running = 0;

/**
 * Processes waiting documents until none is left or the time is up. Safe to call at any
 * time and from several servers: the database gives each job to one runner only.
 */
export async function runDocumentJobs() {
  if (running >= MAX_PARALLEL) return;
  const db = createAdminClient();
  running++;
  let after = async () => {};
  const stopAt = Date.now() + RUN_MS;
  /** The students whose material changed. */
  const changed = new Set<string>();
  try {
    const hasTime = () => Date.now() < stopAt;
    while (hasTime()) {
      const jobs = unwrap(await db.rpc("claim_document_job", { p_lease_seconds: LEASE_SECONDS }));
      if (jobs.length > 0) {
        if (await runJob(db, jobs[0], hasTime)) changed.add(jobs[0].user_id);
        continue;
      }
      const wait = await timeUntilRetry(db);
      if (wait === null || Date.now() + wait > stopAt) break;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
    // Lessons whose material changed are written again, once the documents are done.
    const lessonsUntil = stopAt - RUN_MS + LESSON_RUN_MS;
    if (Date.now() < lessonsUntil) {
      after = async () => {
        await runExamJobs(lessonsUntil);
        await runLessonJobs(lessonsUntil);
      };
    } else after = () => continueInNewRequest(db);
  } catch (error) {
    console.error("Document processing stopped", error);
  } finally {
    running--;
  }
  await Promise.all([
    after().catch((error) => console.error("Continuing the work failed", error)),
    ...[...changed].map((userId) =>
      prepareSearch(db, userId, stopAt - RUN_MS + INDEX_RUN_MS - Date.now()),
    ),
  ]);
}

/** Returns whether the document was completed. */
async function runJob(db: AdminClient, job: Job, hasTime: () => boolean) {
  const lost = new AbortController();
  // Keeps the job ours while we work, and stops when the student deleted the document.
  const heartbeat = setInterval(async () => {
    const { data, error } = await db
      .from("document_processing_jobs")
      .update({ lease_until: new Date(Date.now() + LEASE_SECONDS * 1000).toISOString() })
      .eq("id", job.id)
      .eq("lease_id", job.lease_id!)
      .select("id");
    if (!error && data.length === 0) lost.abort();
  }, HEARTBEAT_MS);

  try {
    if (job.attempts >= MAX_ATTEMPTS) {
      throw new IngestionError("העיבוד נעצר כמה פעמים באמצע. אפשר לנסות שוב.", "manual");
    }
    const done = await processDocument({
      db,
      ask: askForMaterial(db, job.user_id, askAi),
      job,
      hasTime,
      signal: lost.signal,
    });
    if (done) return await completeJob(db, job);
    // Progress was made, so earlier failures no longer count.
    await releaseJob(db, job, { attempts: 0 });
  } catch (error) {
    if (!lost.signal.aborted) await failJob(db, job, error);
  } finally {
    clearInterval(heartbeat);
  }
  return false;
}

async function releaseJob(
  db: AdminClient,
  job: Job,
  values: Partial<Omit<Job, "id" | "document_id" | "user_id">>,
) {
  const rows = unwrap(
    await db
      .from("document_processing_jobs")
      .update({ ...values, lease_id: null, lease_until: null })
      .eq("id", job.id)
      .eq("lease_id", job.lease_id!)
      .select("id"),
  );
  return rows.length > 0;
}

async function completeJob(db: AdminClient, job: Job) {
  const status = (await needsReview(db, job.document_id)) ? "needs_review" : "completed";
  const finished_at = new Date().toISOString();
  if (!(await releaseJob(db, job, { status, progress: 100, last_error: null, finished_at }))) {
    return false;
  }
  unwrap(await db.from("uploaded_documents").update({ status }).eq("id", job.document_id));
  await refreshLessons(db, job.user_id);
  return true;
}

/** Something was read with doubt, or could not be confirmed in the source. */
async function needsReview(db: AdminClient, documentId: string) {
  const counts = await Promise.all([
    db
      .from("document_pages")
      .select("*", { count: "exact", head: true })
      .eq("document_id", documentId)
      .not("issue", "is", null),
    db
      .from("document_facts")
      .select("*", { count: "exact", head: true })
      .eq("document_id", documentId)
      .eq("verified", false),
    db
      .from("document_sections")
      .select("*", { count: "exact", head: true })
      .eq("document_id", documentId)
      .neq("unclear", "[]"),
  ]);
  return counts.some(({ count, error }) => {
    if (error) throw new Error(error.message);
    return (count ?? 0) > 0;
  });
}

async function failJob(db: AdminClient, job: Job, error: unknown) {
  const known =
    error instanceof IngestionError
      ? error
      : new IngestionError("משהו השתבש בעיבוד הקובץ. אפשר לנסות שוב.", "auto", { cause: error });
  console.error(`Document ${job.document_id} failed:`, known.message, known.cause ?? "");

  // Waiting for the AI service is not a failed attempt.
  const isWaiting = known.reason === "quota" || known.reason === "busy";
  const attempts = isWaiting ? job.attempts : job.attempts + 1;
  if (known.retry === "auto" && attempts < MAX_ATTEMPTS) {
    // 10 seconds, then 30, 90 and 270.
    const delay = known.retryAfterMs ?? 10_000 * 3 ** Math.max(0, attempts - 1);
    const waiting = await releaseJob(db, job, {
      attempts,
      status: "pending",
      last_error: known.message,
      next_attempt_at: new Date(Date.now() + delay).toISOString(),
    });
    if (waiting && delay > LONG_WAIT_MS) {
      unwrap(
        await db.from("uploaded_documents").update({ status: "pending" }).eq("id", job.document_id),
      );
    }
    return;
  }
  const failed = await releaseJob(db, job, {
    attempts,
    status: "failed",
    last_error: known.message,
    can_retry: known.retry !== "never",
    finished_at: new Date().toISOString(),
  });
  if (failed) {
    unwrap(
      await db.from("uploaded_documents").update({ status: "failed" }).eq("id", job.document_id),
    );
  }
}

/** Milliseconds until a failed job may run again, or null when none is waiting. */
async function timeUntilRetry(db: AdminClient) {
  const jobs = unwrap(
    await db
      .from("document_processing_jobs")
      .select("next_attempt_at")
      .eq("status", "pending")
      .gt("next_attempt_at", new Date().toISOString())
      .order("next_attempt_at")
      .limit(1),
  );
  if (jobs.length === 0) return null;
  return Math.max(0, Date.parse(jobs[0].next_attempt_at) - Date.now()) + 250;
}

/** Hosts limit how long one request may run, so long work goes on in a new one. */
async function continueInNewRequest(db: AdminClient) {
  const secret = env.jobsSecret;
  if (!secret) return;
  const [documents, lessons, exams] = await Promise.all([
    db
      .from("document_processing_jobs")
      .select("id")
      .in("status", ["pending", "processing"])
      .lte("next_attempt_at", new Date(Date.now() + 60_000).toISOString())
      .limit(1)
      .then(unwrap),
    db
      .from("lesson_contents")
      .select("lesson_id")
      .eq("status", "waiting")
      .lte("next_attempt_at", new Date().toISOString())
      .limit(1)
      .then(unwrap),
    db
      .from("written_exams")
      .select("id")
      .in("status", ["preparing", "grading"])
      .eq("is_stopped", false)
      .lte("next_attempt_at", new Date().toISOString())
      .limit(1)
      .then(unwrap),
  ]);
  if (documents.length + lessons.length + exams.length === 0) return;
  await fetch(`${env.siteUrl}/api/jobs/run`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(10_000),
  });
}

/** After a document was deleted: rewrites the concepts that it took part in. */
export async function refreshKnowledge(userId: string) {
  if (!isAiConfigured()) return;
  try {
    const stopAt = Date.now() + RUN_MS;
    const db = createAdminClient();
    await mergeWaitingConcepts({
      db,
      ask: askForMaterial(db, userId, askAi),
      userId,
      signal: AbortSignal.timeout(RUN_MS + 60_000),
      hasTime: () => Date.now() < stopAt,
    });
    await refreshLessons(db, userId);
    unwrap(await db.rpc("refresh_practice_material", { p_user_id: userId }));
    const startedAt = stopAt - RUN_MS;
    await Promise.all([
      prepareSearch(db, userId, startedAt + INDEX_RUN_MS - Date.now()),
      Date.now() < startedAt + LESSON_RUN_MS ? runLessonJobs() : null,
    ]);
  } catch (error) {
    // The concepts stay marked, and the next document that is processed merges them.
    console.error("Refreshing the knowledge base stopped", error);
  }
}
