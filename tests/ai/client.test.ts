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

  it("asks the next model at once when a student waits and the minute of the first is full", async () => {
    const askAi = await loadClient();
    const full = { error: { code: "rate_limit", message: "Please retry in 50s." } };
    fetchMock.mockImplementation(async (_, init) =>
      String(init?.body).includes("gemini-3.5-flash-lite") ? answer(429, full) : completed(),
    );
    const watched = { ...request, task: "tutor" } as const;
    expect(await askAi(watched)).toEqual({ ok: true });
    expect(await askAi(watched)).toEqual({ ok: true });
    expect(calls().map((call) => call.model)).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-3.1-flash-lite",
    ]);
  });

  it("does not leave a waiting student without an answer when every minute is full", async () => {
    const askAi = await loadClient();
    const full = { error: { code: "rate_limit", message: "Please retry in 50s." } };
    fetchMock.mockImplementation(async () => answer(429, full));
    await expect(askAi({ ...request, task: "tutor" })).rejects.toMatchObject({
      reason: "quota",
      message: "כמה תלמידים משתמשים עכשיו ב־AI יחד. אפשר לנסות שוב בעוד דקה.",
    });
    expect(calls()).toHaveLength(3);
  });

  it("says when the quota of the day comes back", async () => {
    const askAi = await loadClient();
    const used = { error: { code: "quota_exceeded", message: "limit: 20 requests per day" } };
    fetchMock.mockImplementation(async () => answer(429, used));
    await expect(askAi(request)).rejects.toMatchObject({
      reason: "quota",
      message: expect.stringMatching(/נגמרה לכל התלמידים. היא מתחדשת (היום|מחר) בשעה \d\d:\d\d/),
    });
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

describe("streamAi and embedTexts", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const event = (value: unknown) => `event: x\ndata: ${JSON.stringify(value)}\n\n`;
  const words = (text: string) =>
    event({ event_type: "step.delta", delta: { type: "text", text } });
  const end = event({ event_type: "interaction.completed", interaction: { status: "completed" } });
  /** Cut in the middle of events and letters, as networks do. */
  const stream = (text: string) => {
    const bytes = new TextEncoder().encode(text);
    return new Response(
      new ReadableStream({
        start(controller) {
          for (let i = 0; i < bytes.length; i += 9) controller.enqueue(bytes.slice(i, i + 9));
          controller.close();
        },
      }),
    );
  };
  const load = async () => {
    vi.resetModules();
    return import("@/server/ai/client");
  };
  const collect = async (answer: AsyncIterable<string>) => {
    const pieces: string[] = [];
    for await (const piece of answer) pieces.push(piece);
    return pieces;
  };
  const question = { task: "tutor", instructions: "", text: "" } as const;

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_BASE_URL", "http://gemini.test");
    vi.stubEnv("GEMINI_GATEWAY_URL", "");
  });
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("yields the words as they come", async () => {
    const { streamAi } = await load();
    fetchMock.mockResolvedValue(stream(words("שלום ") + words("לך") + end));
    expect(await collect(streamAi(question))).toEqual(["שלום ", "לך"]);
  });

  it("moves to the next model before the first words, and not after them", async () => {
    const { streamAi } = await load();
    fetchMock.mockResolvedValueOnce(overloaded()).mockResolvedValueOnce(stream(words("כן") + end));
    expect(await collect(streamAi(question))).toEqual(["כן"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockReset().mockResolvedValue(stream(words("חצי")));
    await expect(collect(streamAi(question))).rejects.toThrow("נקטעה");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("says that the quota is used up when no model is left", async () => {
    const { streamAi } = await load();
    const limit = { error: { code: "quota_exceeded", message: "limit: 20 requests per day" } };
    fetchMock.mockImplementation(async () => answer(429, limit));
    await expect(collect(streamAi(question))).rejects.toMatchObject({ reason: "quota" });
    const calls = fetchMock.mock.calls.length;
    await expect(collect(streamAi(question))).rejects.toMatchObject({ reason: "quota" });
    expect(fetchMock).toHaveBeenCalledTimes(calls);
  });

  it("asks for one vector for each text, and refuses an incomplete answer", async () => {
    const { embedTexts, EMBEDDING_SIZE } = await load();
    const values = Array<number>(EMBEDDING_SIZE).fill(0.1);
    fetchMock.mockImplementation(async () => answer(200, { embeddings: [{ values }] }));
    expect(await embedTexts(["א"])).toEqual([values]);
    expect(String(fetchMock.mock.calls[0][0])).toContain(":batchEmbedContents");
    await expect(embedTexts(["א", "ב"])).rejects.toThrow();
  });
});
