import "server-only";

import type { Database, Json } from "@/lib/supabase/database.types";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { askAi } from "@/server/ai/client";
import { askForMaterial } from "@/server/daily-limit";
import { IngestionError } from "@/server/ingestion/types";
import { loadLessonSource } from "@/server/lessons/source";
import { writeLesson, type LessonDraft } from "@/server/lessons/write";

type LessonRow = Database["public"]["Tables"]["lesson_contents"]["Row"];
type LessonUpdate = Omit<Database["public"]["Tables"]["lesson_contents"]["Update"], "user_id">;

/** Longer than one request to the AI may take. Extended after every answer. */
const LEASE_SECONDS = 240;
const REQUEST_TIMEOUT_MS = 200_000;
const MAX_ATTEMPTS = 5;
/** No new request to the AI starts later than this, so that it can end within 300 seconds. */
export const LESSON_RUN_MS = 90_000;
const MAX_PARALLEL = 2;

let running = 0;

/**
 * Writes the waiting lessons until none is left or the time is up. Safe to call at any time and
 * from several servers: the database gives each lesson to one runner only.
 */
export async function runLessonJobs(stopAt = Date.now() + LESSON_RUN_MS) {
  if (running >= MAX_PARALLEL) return;
  running++;
  try {
    const db = createAdminClient();
    const hasTime = () => Date.now() < stopAt;
    while (hasTime()) {
      const [row] = unwrap(await db.rpc("claim_lesson", { p_lease_seconds: LEASE_SECONDS }));
      if (!row) break;
      await runLesson(db, row, hasTime);
    }
  } catch (error) {
    console.error("Writing lessons stopped", error);
  } finally {
    running--;
  }
}

async function runLesson(db: AdminClient, row: LessonRow, hasTime: () => boolean) {
  try {
    if (row.attempts >= MAX_ATTEMPTS) {
      throw new IngestionError("הכתיבה נעצרה כמה פעמים באמצע. אפשר לנסות שוב.", "manual");
    }
    const loaded = await loadLessonSource(db, row.user_id, row.lesson_id);
    if (!loaded) {
      throw new IngestionError("אין כרגע בחומרים שלך מידע על הנושא הזה.", "manual");
    }
    const content = await writeLesson({
      ...loaded,
      draft: row.draft as unknown as LessonDraft | null,
      save: (draft) =>
        update(db, row, {
          draft: draft as unknown as Json,
          // An answer arrived, so earlier failures no longer count.
          attempts: 0,
          lease_until: new Date(Date.now() + LEASE_SECONDS * 1000).toISOString(),
        }),
      canStart: hasTime,
      ask: askForMaterial(db, row.user_id, (request) =>
        askAi({ ...request, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }),
      ),
    });
    if (!content) {
      await release(db, row, { status: "waiting" });
      return;
    }
    await release(db, row, {
      status: "ready",
      content: content as unknown as Json,
      source_key: loaded.sourceKey,
      is_starter: false,
      draft: null,
      attempts: 0,
      last_error: null,
      written_at: new Date().toISOString(),
    });
  } catch (error) {
    await fail(db, row, error);
  }
}

async function update(db: AdminClient, row: LessonRow, values: LessonUpdate) {
  const rows = unwrap(
    await db
      .from("lesson_contents")
      .update(values)
      .eq("user_id", row.user_id)
      .eq("lesson_id", row.lesson_id)
      .eq("lease_id", row.lease_id!)
      .select("lesson_id"),
  );
  if (rows.length === 0) throw new Error("Another runner took over this lesson");
}

const release = (db: AdminClient, row: LessonRow, values: LessonUpdate) =>
  update(db, row, { ...values, lease_id: null, lease_until: null });

async function fail(db: AdminClient, row: LessonRow, error: unknown) {
  const known =
    error instanceof IngestionError
      ? error
      : new IngestionError("משהו השתבש בכתיבת השיעור. אפשר לנסות שוב.", "auto", { cause: error });
  console.error(`Lesson ${row.lesson_id} failed:`, known.message, known.cause ?? "");
  // `row` may be older than the last saved part, which set the attempts back to zero.
  const { attempts } = unwrap(
    await db
      .from("lesson_contents")
      .select("attempts")
      .eq("user_id", row.user_id)
      .eq("lesson_id", row.lesson_id)
      .single(),
  );
  // Waiting for a quota or an overloaded model is not a failed attempt.
  const next = known.reason === "quota" || known.reason === "busy" ? attempts : attempts + 1;
  const again = known.retry === "auto" && next < MAX_ATTEMPTS;
  // 10 seconds, then 30, 90 and 270.
  const delay = known.retryAfterMs ?? 10_000 * 3 ** (next - 1);
  await release(db, row, {
    status: again ? "waiting" : "failed",
    attempts: next,
    last_error: known.message,
    next_attempt_at: new Date(Date.now() + (again ? delay : 0)).toISOString(),
  }).catch((lost) => console.error("The failure of a lesson was not saved", lost));
}

/** Asks for a new text for lessons whose material changed. Lessons nobody opened stay unwritten. */
export async function refreshLessons(db: AdminClient, userId: string) {
  unwrap(await db.rpc("queue_outdated_lessons", { p_user_id: userId }));
}
