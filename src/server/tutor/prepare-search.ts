import "server-only";

import type { AdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { asMaterial, embedTexts, isAiConfigured } from "@/server/ai/client";
import { IngestionError } from "@/server/ingestion/types";

const TEXTS_PER_REQUEST = 40;
/** The free tier counts every text, 100 a minute. The rest is left for students' questions. */
const TEXTS_PER_MINUTE = 80;

/** What was sent in the last minute. */
let sent: { at: number; texts: number }[] = [];
/** Students whose index is being prepared by this server right now. */
const busy = new Set<string>();

/**
 * Brings the search index in line with the student's documents, and sends new texts to the
 * embedding model until none is left or the time is up. Never throws: a text without an
 * embedding is still found by its words, and the next call continues.
 * Returns whether the index is complete.
 */
export async function prepareSearch(db: AdminClient, userId: string, maxMs: number) {
  if (busy.has(userId)) return false;
  busy.add(userId);
  const stopAt = Date.now() + maxMs;
  try {
    let waiting = unwrap(await db.rpc("refresh_search_chunks", { p_user_id: userId }));
    if (waiting > 0) {
      waiting = unwrap(await db.rpc("reuse_chunk_embeddings", { p_user_id: userId }));
    }
    while (
      waiting > 0 &&
      isAiConfigured() &&
      (await waitForTurn(Math.min(waiting, TEXTS_PER_REQUEST), stopAt))
    ) {
      const chunks = unwrap(
        await db
          .from("search_chunks")
          .select("id, title, content, content_hash")
          .eq("user_id", userId)
          .is("embedding", null)
          // Concepts first: they say the most in the fewest words.
          .order("kind")
          .order("id")
          .limit(TEXTS_PER_REQUEST),
      );
      if (chunks.length === 0) return true;
      sent.push({ at: Date.now(), texts: chunks.length });
      const vectors = await embedTexts(
        chunks.map((chunk) => asMaterial(chunk.title, chunk.content)),
        AbortSignal.timeout(Math.max(1000, stopAt - Date.now())),
      ).catch(async (error) => {
        // Another server may have used the minute up.
        const wait = error instanceof IngestionError ? error.retryAfterMs : undefined;
        if (!wait || Date.now() + wait >= stopAt) throw error;
        await sleep(wait);
        return null;
      });
      if (!vectors) continue;
      unwrap(
        await db.rpc("save_chunk_embeddings", {
          p_rows: chunks.map((chunk, index) => ({
            id: chunk.id,
            hash: chunk.content_hash,
            embedding: JSON.stringify(vectors[index]),
          })),
        }),
      );
      waiting -= chunks.length;
    }
    return waiting <= 0;
  } catch (error) {
    const known = error instanceof IngestionError;
    console.error("Preparing the search stopped:", known ? (error.cause ?? error.message) : error);
    return false;
  } finally {
    busy.delete(userId);
  }
}

/** Waits until this many texts fit in the minute. False when that is after `stopAt`. */
async function waitForTurn(texts: number, stopAt: number): Promise<boolean> {
  sent = sent.filter(({ at }) => at > Date.now() - 60_000);
  const used = sent.reduce((sum, request) => sum + request.texts, 0);
  const wait = used + texts > TEXTS_PER_MINUTE ? sent[0].at + 60_500 - Date.now() : 0;
  if (Date.now() + wait >= stopAt) return false;
  if (wait === 0) return true;
  await sleep(wait);
  return waitForTurn(texts, stopAt);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
