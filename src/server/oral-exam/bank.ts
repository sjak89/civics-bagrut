import "server-only";

import type { AdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";

import { BAGRUT_COLUMNS, toBagrutQuestion, type BagrutQuestion } from "./plan";

const KEEP_MS = 10 * 60_000;
let kept: { questions: BagrutQuestion[]; until: number } | null = null;

/** All questions of past examinations. They hardly ever change, so a copy is kept in memory. */
export async function loadBank(db: AdminClient) {
  if (kept && kept.until > Date.now()) return kept.questions;
  const rows = await fetchAll((from, to) =>
    db.from("bagrut_questions").select(BAGRUT_COLUMNS).order("id").range(from, to),
  );
  const questions = rows.map(toBagrutQuestion);
  if (questions.length > 0) kept = { questions, until: Date.now() + KEEP_MS };
  return questions;
}
