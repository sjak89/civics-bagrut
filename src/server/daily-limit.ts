import "server-only";

import { ApiError } from "@/lib/api/route";
import type { AdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import type { AskAi } from "@/server/ai/client";
import { IngestionError } from "@/server/ingestion/types";

/**
 * All students share one free quota of the AI, so each of them gets a part of it every day. The
 * database counts, because every server has a memory of its own. A day begins at midnight in
 * Israel.
 */
const LIMITS = {
  drawings: 25,
  films: 30,
  grading: 60,
  "lesson-questions": 40,
  questions: 40,
  voice: 150,
} as const;

/** Everything that a student asks for, together. The live voice has a quota of its own. */
const ACTIONS_PER_DAY = 150;
/** Requests for analysing a student's documents and for writing lessons from them. */
const MATERIAL_REQUESTS_PER_DAY = 200;

async function count(db: AdminClient, userId: string, kind: string, limit: number) {
  return unwrap(
    await db.rpc("count_ai_use", { p_user_id: userId, p_kind: kind, p_limit: limit }),
  ) as boolean;
}

/** Counts one use, and refuses it after the student's part for today. `message` says of what. */
export async function countToday(
  db: AdminClient,
  userId: string,
  kind: keyof typeof LIMITS,
  message = "הגעת למכסה היומית שלך. אפשר להמשיך מחר.",
) {
  if (!(await count(db, userId, kind, LIMITS[kind]))) {
    throw new ApiError(429, "daily_limit", message);
  }
  if (kind !== "voice") await countAction(db, userId);
}

/** For what has a counter of its own, such as the questions to the tutor. */
export async function countAction(db: AdminClient, userId: string) {
  if (!(await count(db, userId, "actions", ACTIONS_PER_DAY))) {
    throw new ApiError(
      429,
      "daily_limit",
      "השתמשת היום בכל החלק שלך ב־AI, שמשותף לכל התלמידים. אפשר להמשיך מחר. השיעורים והתרגול שכבר מוכנים פתוחים כרגיל.",
    );
  }
}

/**
 * The AI for work in the background. A student who adds many documents waits until tomorrow
 * with the rest of them, so that something is left for the others.
 */
export function askForMaterial(db: AdminClient, userId: string, ask: AskAi): AskAi {
  return async (request) => {
    if (!(await count(db, userId, "material", MATERIAL_REQUESTS_PER_DAY))) {
      throw new IngestionError("הגעת למכסה היומית של עיבוד חומרים. העבודה תמשיך לבד מחר.", "auto", {
        reason: "quota",
        retryAfterMs: untilTomorrow(),
      });
    }
    return ask(request);
  };
}

/** Milliseconds until the next midnight in Israel, with a minute extra. */
export function untilTomorrow(now = Date.now()) {
  const time = new Date(now).toLocaleTimeString("en-GB", { timeZone: "Asia/Jerusalem" });
  const [hours, minutes, seconds] = time.split(":").map(Number);
  return (24 * 3600 - (hours * 3600 + minutes * 60 + seconds) + 60) * 1000;
}
