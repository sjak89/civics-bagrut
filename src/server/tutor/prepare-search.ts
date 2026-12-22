import "server-only";

import type { AdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { asMaterial, embedTexts, isAiConfigured } from "@/server/ai/client";
import { IngestionError } from "@/server/ingestion/types";

const TEXTS_PER_REQUEST = 40;

/**
 * Brings the search index in line with the student's documents, and sends new texts to the
 * embedding model until none is left or the time is up. Never throws: a text without an
 * embedding is still found by its words, and the next call continues.
 * Returns whether the index is complete.
 */
export async function prepareSearch(db: AdminClient, userId: string, maxMs: number) {
  const stopAt = Date.now() + maxMs;
  try {
    let waiting = unwrap(await db.rpc("refresh_search_chunks", { p_user_id: userId }));
    while (waiting > 0 && isAiConfigured() && Date.now() < stopAt) {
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
      const vectors = await embedTexts(
        chunks.map((chunk) => asMaterial(chunk.title, chunk.content)),
        AbortSignal.timeout(Math.max(1000, stopAt - Date.now())),
      );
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
  }
}
