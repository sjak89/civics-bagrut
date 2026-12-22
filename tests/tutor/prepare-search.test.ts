import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { AdminClient } from "@/lib/supabase/admin";

const embedTexts = vi.fn(async (texts: string[]) => texts.map(() => [1]));
vi.mock("@/server/ai/client", () => ({
  asMaterial: (title: string, text: string) => `${title} ${text}`,
  embedTexts: (texts: string[]) => embedTexts(texts),
  isAiConfigured: () => true,
}));

/** A student with this many texts that wait for a vector. */
function student(waiting: number) {
  const query = {
    limit: async (size: number) => ({
      data: Array.from({ length: Math.min(waiting, size) }, (_, id) => ({ id: String(id) })),
      error: null,
    }),
  };
  const chain: object = new Proxy(query, {
    get: (target, name) => (name === "limit" ? target.limit : () => chain),
  });
  const rpc = async (name: string, args: { p_rows?: unknown[] }) => {
    if (name === "save_chunk_embeddings") waiting -= args.p_rows!.length;
    return { data: waiting, error: null };
  };
  return { from: () => chain, rpc } as unknown as AdminClient;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  embedTexts.mockClear();
});
afterEach(() => vi.useRealTimers());

it("does not make students with little material wait for each other", async () => {
  const { prepareSearch } = await import("@/server/tutor/prepare-search");
  for (let i = 0; i < 20; i++) expect(await prepareSearch(student(2), `s${i}`, 5_000)).toBe(true);
});

it("sends at most 80 texts in a minute", async () => {
  const { prepareSearch } = await import("@/server/tutor/prepare-search");
  const done = prepareSearch(student(100), "s", 120_000);
  await vi.advanceTimersByTimeAsync(59_000);
  expect(embedTexts.mock.calls.flatMap(([texts]) => texts)).toHaveLength(80);
  await vi.advanceTimersByTimeAsync(2_000);
  expect(await done).toBe(true);
  expect(embedTexts.mock.calls.flatMap(([texts]) => texts)).toHaveLength(100);
});
