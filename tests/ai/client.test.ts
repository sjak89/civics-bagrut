import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const completed = answer.bind(null, 200, {
  status: "completed",
  steps: [{ type: "model_output", content: [{ type: "text", text: '{"ok":true}' }] }],
});
const overloaded = answer.bind(null, 503, { error: { code: "service_unavailable" } });

const request = {
  task: "analysis",
  name: "test",
  instructions: "",
  text: "",
  schema: z.object({ ok: z.boolean() }),
} as const;

/** The client remembers which models rest, so every test loads it anew. */
async function loadClient() {
  vi.resetModules();
  return (await import("@/server/ai/client")).askAi;
}

describe("askAi", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const calls = () =>
    fetchMock.mock.calls.map(([url, init]) => ({
      url: String(url),
      headers: init?.headers as Record<string, string>,
      model: JSON.parse(String(init?.body)).model as string,
    }));

  beforeEach(() => {
    // Pauses between tries end at once.
    vi.stubGlobal("setTimeout", (done: () => void) => queueMicrotask(done));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_BASE_URL", "http://gemini.test");
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("moves on to the next model when one is overloaded, and starts there next time", async () => {
    const askAi = await loadClient();
    fetchMock.mockImplementation(async (_, init) =>
      String(init?.body).includes("gemini-3.5-flash-lite") ? overloaded() : completed(),
    );
    expect(await askAi(request)).toEqual({ ok: true });
    expect(await askAi(request)).toEqual({ ok: true });
    expect(calls().map((call) => call.model)).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-3.1-flash-lite",
    ]);
  });

  it("waits, without counting a failed attempt, when all models are overloaded", async () => {
    const askAi = await loadClient();
    fetchMock.mockImplementation(async () => overloaded());
    await expect(askAi(request)).rejects.toMatchObject({ reason: "busy", retry: "auto" });
  });

  it("writes Hebrew abbreviations so that they cannot end a JSON text", async () => {
    const askAi = await loadClient();
    fetchMock.mockImplementation(async () => completed());
    await askAi({ ...request, text: 'נקבע ע"י הכנסת, "כך"' });
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.input[0].text).toBe('נקבע ע״י הכנסת, "כך"');
  });

  it("goes through the Edge Function when the key is kept in Supabase", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_GATEWAY_URL", "http://gateway.test");
    vi.stubEnv("SUPABASE_SECRET_KEY", "server-key");
    const askAi = await loadClient();
    fetchMock.mockImplementation(async () => completed());
    await askAi(request);
    expect(calls()[0]).toMatchObject({
      url: "http://gateway.test/interactions",
      headers: { apikey: "server-key" },
    });
  });
});
