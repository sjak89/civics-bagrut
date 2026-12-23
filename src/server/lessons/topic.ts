import "server-only";

import type { getSession } from "@/lib/auth/session";
import { findMaterial } from "@/server/tutor/search";

type StudentClient = NonNullable<Awaited<ReturnType<typeof getSession>>>["supabase"];

const KEEP_MS = 15 * 60_000;
const MAX_KEPT = 100;
const kept = new Map<string, { at: number; found: ReturnType<typeof find> }>();

/**
 * What the student's documents say about a topic. The film and the voice ask for the same thing
 * at the same time, so the answer is kept for a while.
 */
export function topicMaterial(supabase: StudentClient, userId: string, topic: string) {
  const key = `${userId} ${topic}`;
  const known = kept.get(key);
  if (known && Date.now() - known.at < KEEP_MS) return known.found;
  const found = find(supabase, topic);
  kept.set(key, { at: Date.now(), found });
  found.catch(() => kept.delete(key));
  if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value!);
  return found;
}

async function find(supabase: StudentClient, topic: string) {
  const { concepts, passages } = await findMaterial(supabase, topic, { factIds: [], pages: [] });
  return {
    text: [
      ...concepts.map(
        (concept) => `${concept.name}:\n${concept.items.map((item) => item.text).join("\n")}`,
      ),
      ...passages.map((passage) => passage.item.text),
    ].join("\n\n"),
    terms: concepts.map((concept) => concept.name),
  };
}
