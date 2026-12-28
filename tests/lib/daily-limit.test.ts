import { describe, expect, it } from "vitest";
import { z } from "zod";

import type { AdminClient } from "@/lib/supabase/admin";
import type { AskAi } from "@/server/ai/client";
import { askForMaterial, countToday, untilTomorrow } from "@/server/daily-limit";

/** Counts like public.count_ai_use. `used` holds what was used before. */
function counters(used: Record<string, number> = {}) {
  const db = {
    rpc: async (_: string, { p_user_id, p_kind, p_limit }: Record<string, string | number>) => {
      const key = `${p_user_id} ${p_kind}`;
      if ((used[key] ?? 0) >= Number(p_limit)) return { data: false, error: null };
      used[key] = (used[key] ?? 0) + 1;
      return { data: true, error: null };
    },
  } as unknown as AdminClient;
  return { db, used };
}

describe("the part of one student in the shared quota", () => {
  it("stops one student and not another", async () => {
    const { db } = counters({ "noa films": 30 });
    await expect(countToday(db, "noa", "films")).rejects.toMatchObject({ status: 429 });
    await expect(countToday(db, "dan", "films")).resolves.toBeUndefined();
  });

  it("limits everything together, but not the voice, which has a quota of its own", async () => {
    const { db } = counters({ "noa actions": 150 });
    await expect(countToday(db, "noa", "grading")).rejects.toMatchObject({ code: "daily_limit" });
    await expect(countToday(db, "noa", "voice")).resolves.toBeUndefined();
  });

  it("puts the rest of a student's material off until tomorrow", async () => {
    const { db } = counters({ "noa material": 199 });
    const request = { task: "analysis", name: "x", instructions: "", text: "", schema: z.any() };
    const ask = askForMaterial(db, "noa", (async () => "done") as AskAi);
    await expect(ask(request as never)).resolves.toBe("done");
    await expect(ask(request as never)).rejects.toMatchObject({ retry: "auto", reason: "quota" });
  });
});

it("knows how long it is until midnight in Israel", () => {
  expect(untilTomorrow(Date.parse("2026-12-28T21:59:00Z"))).toBe(2 * 60_000);
  expect(untilTomorrow(Date.parse("2026-07-01T20:00:00Z"))).toBe(61 * 60_000);
});
