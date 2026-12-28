import "server-only";

import { z } from "zod";

import { env } from "@/lib/env";
import { IngestionError } from "@/server/ingestion/types";

import { quotaError } from "./quota";

/**
 * What a request is for. Free quotas are counted for each model separately, and free
 * models are often overloaded. A task moves on to its next model in both cases.
 * The larger models allow 20 requests a day (seen on 2026-12-22), and a long document
 * needs dozens, so only lessons start with them.
 */
const TASKS = {
  /** Reading scans, photos and handwriting. */
  vision: {
    models: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"],
    thinking: "low",
  },
  /** Finding facts in a document. */
  analysis: {
    models: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"],
    thinking: "low",
  },
  /** Combining what several documents say. */
  merge: {
    models: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"],
    thinking: "medium",
  },
  /** Writing long texts. */
  lesson: {
    models: [
      "gemini-3.8-flash",
      "gemini-3.6-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
    ],
    thinking: "medium",
  },
  /** Short answers to a student who is waiting. */
  tutor: {
    models: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"],
    thinking: "low",
    firstWaitMs: 15_000,
  },
  /**
   * Writing animated scenes, while the student waits or already watches the scenes before. The
   * larger models took 40 seconds and more for a part of a lesson, and it was not better.
   */
  scenes: {
    models: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"],
    thinking: "low",
    firstWaitMs: 15_000,
  },
  /** What the first scenes left out. It is short, and the larger models are kept for lessons. */
  missing_scenes: {
    models: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"],
    thinking: "low",
    firstWaitMs: 15_000,
  },
  /** Writing practice and exam questions, while the student waits. */
  questions: {
    models: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"],
    thinking: "medium",
    firstWaitMs: 45_000,
  },
  /** Grading open answers. The same model order for everyone, so that grades are comparable. */
  grading: {
    models: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"],
    thinking: "medium",
    firstWaitMs: 30_000,
  },
} as const satisfies Record<
  string,
  {
    models: readonly string[];
    thinking: string;
    /** For a student who is waiting: when the next model takes over from a silent one. */
    firstWaitMs?: number;
  }
>;

export type AiTask = keyof typeof TASKS;

const DEFAULT_URL = "https://generativelanguage.googleapis.com/v1beta";
/** The Edge Function has 150 seconds for one request. */
const REQUEST_TIMEOUT_MS = 140_000;
/** An overloaded model may not answer at all, so it gets less time while there is another. */
const FIRST_MODELS_TIMEOUT_MS = 75_000;
/** How long one call may wait for the per-minute limit before it gives up for now. */
const MAX_WAIT_MS = 90_000;
/** The same while a student looks at the screen. */
const MAX_WATCHED_WAIT_MS = 15_000;
const MAX_TRIES = 4;
/** An overloaded model gets two tries, and then the next model takes over for a while. */
const BUSY_TRIES = 2;
const BUSY_REST_MS = 120_000;
const BUSY_RETRY_MS = 60_000;

export interface AiRequest<T> {
  task: AiTask;
  /** Names the answer, in snake_case. Used in logs and tests. */
  name: string;
  instructions: string;
  text: string;
  /** JPEG or PNG images as data URLs. */
  images?: string[];
  schema: z.ZodType<T>;
  signal?: AbortSignal;
}

/** Sends one request and returns an answer that matches the schema. */
export type AskAi = <T>(request: AiRequest<T>) => Promise<T>;

/**
 * Where requests go. With GEMINI_API_KEY they go straight to Gemini. Without it they go
 * through the `gemini` Edge Function, which adds the key that is saved in Supabase.
 */
function connection(): { url: string; headers: Record<string, string> } | null {
  const { GEMINI_API_KEY, GEMINI_BASE_URL, GEMINI_GATEWAY_URL, GEMINI_GATEWAY_KEY } = process.env;
  if (GEMINI_API_KEY) {
    return { url: GEMINI_BASE_URL || DEFAULT_URL, headers: { "x-goog-api-key": GEMINI_API_KEY } };
  }
  if (GEMINI_GATEWAY_URL) {
    return {
      url: GEMINI_GATEWAY_URL,
      headers: { apikey: GEMINI_GATEWAY_KEY || env.supabaseSecretKey },
    };
  }
  return null;
}

export function isAiConfigured() {
  return connection() !== null;
}

const notConfigured = () =>
  new IngestionError("ניתוח ה־AI עדיין לא הופעל: חסר מפתח Gemini בשרת.", "manual");

/** Models that are resting, until this time. Shared by all requests of this server. */
const minuteLimit = new Map<string, number>();
const dayLimit = new Map<string, number>();
const busyUntil = new Map<string, number>();

export const askAi: AskAi = async (request) => {
  if (!isAiConfigured()) {
    throw notConfigured();
  }
  const { models, firstWaitMs } = { firstWaitMs: undefined, ...TASKS[request.task] };
  /** Then a model whose minute is full is passed over, and not waited for. */
  const isWatched = firstWaitMs !== undefined;
  const giveUpAt = Date.now() + (isWatched ? MAX_WATCHED_WAIT_MS : MAX_WAIT_MS);
  const open = models.filter((model) => (dayLimit.get(model) ?? 0) <= Date.now());
  // Overloaded models are asked last.
  const isResting = (model: string) => isBusy(model) || (isWatched && isMinuteFull(model));
  open.sort((a, b) => Number(isResting(a)) - Number(isResting(b)));
  let passing: IngestionError | null = null;
  for (const model of open) {
    const isLast = model === open.at(-1);
    const timeoutMs = isLast ? REQUEST_TIMEOUT_MS : (firstWaitMs ?? FIRST_MODELS_TIMEOUT_MS);
    try {
      return await askModel(model, request, isWatched && !isLast ? 0 : giveUpAt, timeoutMs);
    } catch (error) {
      if (error instanceof DailyLimitError) {
        dayLimit.set(model, nextQuotaReset());
      } else if (error instanceof BusyError) {
        busyUntil.set(model, Date.now() + BUSY_REST_MS);
        passing = error;
      } else if (isWatched && error instanceof IngestionError && error.reason === "quota") {
        passing = error;
      } else {
        throw error;
      }
    }
  }
  throw passing ?? quotaError(timeUntilOpen(models));
};

/** How long until one of these models may be asked again. */
function timeUntilOpen(models: readonly string[]) {
  const until = models.map((model) =>
    Math.max(dayLimit.get(model) ?? 0, minuteLimit.get(model) ?? 0),
  );
  return Math.max(0, Math.min(...until) - Date.now());
}

class DailyLimitError extends Error {}
class BusyError extends IngestionError {
  constructor(cause: unknown) {
    super("שירות ה־AI לא זמין כרגע.", "auto", {
      cause,
      reason: "busy",
      retryAfterMs: BUSY_RETRY_MS,
    });
  }
}

const isBusy = (model: string) => (busyUntil.get(model) ?? 0) > Date.now();
const isMinuteFull = (model: string) => (minuteLimit.get(model) ?? 0) > Date.now();

async function askModel<T>(
  model: string,
  request: AiRequest<T>,
  giveUpAt: number,
  timeoutMs: number,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    await waitForMinuteLimit(model, giveUpAt, request.signal);
    let failure: IngestionError;
    try {
      return await send(model, request, timeoutMs);
    } catch (error) {
      request.signal?.throwIfAborted();
      if (error instanceof DailyLimitError) throw error;
      if (error instanceof Error && error.name === "TimeoutError") throw new BusyError(error);
      failure =
        error instanceof IngestionError
          ? error
          : // Network failures, and answers that do not match the schema.
            new IngestionError("לא התקבלה תשובה תקינה משירות ה־AI. אפשר לנסות שוב.", "auto", {
              cause: error,
            });
    }
    const tries = failure instanceof BusyError ? BUSY_TRIES : MAX_TRIES;
    if (failure.retry !== "auto" || attempt >= tries) throw failure;
    const pause = (failure.reason === "quota" && failure.retryAfterMs) || 1000 * 2 ** attempt;
    // The limit is shared, so the other requests to this model wait too.
    if (failure.reason === "quota") minuteLimit.set(model, Date.now() + pause);
    else await sleep(pause, request.signal);
  }
}

async function waitForMinuteLimit(model: string, giveUpAt: number, signal?: AbortSignal) {
  for (;;) {
    const wait = (minuteLimit.get(model) ?? 0) - Date.now();
    if (wait <= 0) return;
    if (Date.now() + wait > giveUpAt) {
      throw quotaError(wait);
    }
    // A little spread, so that waiting requests do not all start at once.
    await sleep(wait + Math.random() * 2000, signal);
  }
}

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal!.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener("abort", stop, { once: true });
  });
}

/* ---------- The Gemini Interactions API ---------- */

const answerShape = z.object({
  status: z.string(),
  steps: z
    .array(
      z.object({
        type: z.string(),
        content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
      }),
    )
    .default([]),
});

async function send<T>(model: string, request: AiRequest<T>, timeoutMs: number): Promise<T> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const { url, headers } = connection()!;
  const response = await fetch(`${url}/interactions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({
      model,
      system_instruction: withQuoteRule(request.instructions),
      input: [
        { type: "text", text: withHebrewQuotes(request.text) },
        ...(request.images ?? []).map((image) => {
          const [, mime_type, data] = image.match(/^data:([^;]*);base64,(.*)$/) ?? [];
          return { type: "image", mime_type, data, resolution: "high" };
        }),
      ],
      generation_config: { thinking_level: TASKS[request.task].thinking },
      response_format: jsonFormat(request.schema),
      // Do not keep the student's material for later retrieval.
      store: false,
    }),
    signal: request.signal ? AbortSignal.any([request.signal, timeout]) : timeout,
  });
  const text = await response.text();
  // A gateway on the way may answer an error with a page instead of JSON.
  const body: unknown = response.ok ? JSON.parse(text) : parseOrNull(text);
  const failed = failureIn(response.status, body);
  if (failed) throw failed;

  const { status, steps } = answerShape.parse(body);
  const output = steps
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .map((part) => part.text ?? "")
    .join("");
  if (status !== "completed") {
    throw new IngestionError("התקבלה מה־AI תשובה חלקית. אפשר לנסות שוב.", "auto");
  }
  return request.schema.parse(JSON.parse(output));
}

const jsonFormat = (schema: z.ZodType) => ({
  type: "text",
  mime_type: "application/json",
  schema: toGeminiSchema(schema),
});

const withQuoteRule = (instructions: string) =>
  `${instructions}\n\nIn Hebrew abbreviations write ״ and never ", as in ע״י.`;

/**
 * Inside a Hebrew word, " ends the JSON text that the model is writing: it copied
 * "חוקים הנקבעים ע" from ע"י. The Hebrew mark ״ has no such meaning.
 */
function withHebrewQuotes(text: string) {
  return text.replace(/(?<=[א-ת])["”“](?=[א-ת])/g, "״");
}

function parseOrNull(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/* ---------- Streaming ---------- */

/** How long a student waits for the first words before the next model takes over. */
const FIRST_WORDS_TIMEOUT_MS = 15_000;
/** The same for the last model, and the longest pause in the middle of an answer. */
const SILENCE_TIMEOUT_MS = 40_000;

const streamEventShape = z.object({
  event_type: z.string(),
  delta: z.object({ type: z.string(), text: z.string().optional() }).optional(),
  interaction: z.object({ status: z.string().optional() }).optional(),
  error: z.unknown().optional(),
});

/**
 * Sends one request and yields the text of the answer while it is being written. The next
 * model takes over only before the first words: after them the student is already reading.
 */
export async function* streamAi({
  task,
  instructions,
  text,
  schema,
  signal,
}: Pick<AiRequest<never>, "task" | "instructions" | "text" | "signal"> & {
  /** Makes the answer JSON. The caller checks it, because it arrives in pieces. */
  schema?: z.ZodType;
}): AsyncGenerator<string> {
  if (!isAiConfigured()) throw notConfigured();
  const { models, thinking } = TASKS[task];
  const now = Date.now();
  const open = models
    .filter((model) => (dayLimit.get(model) ?? 0) <= now && (minuteLimit.get(model) ?? 0) <= now)
    .sort((a, b) => Number(isBusy(a)) - Number(isBusy(b)));
  let failure: Error | null = null;
  for (const model of open) {
    let started = false;
    try {
      const body = {
        model,
        system_instruction: withQuoteRule(instructions),
        input: [{ type: "text", text: withHebrewQuotes(text) }],
        generation_config: { thinking_level: thinking },
        ...(schema && { response_format: jsonFormat(schema) }),
        stream: true,
        store: false,
      };
      const firstWait = model === open.at(-1) ? SILENCE_TIMEOUT_MS : FIRST_WORDS_TIMEOUT_MS;
      for await (const words of readStream(body, firstWait, signal)) {
        started = true;
        yield words;
      }
      return;
    } catch (error) {
      signal?.throwIfAborted();
      failure = toFailure(error);
      if (failure instanceof DailyLimitError) dayLimit.set(model, nextQuotaReset());
      else if (failure instanceof BusyError) busyUntil.set(model, Date.now() + BUSY_REST_MS);
      else if (failure instanceof IngestionError && failure.reason === "quota") {
        minuteLimit.set(model, Date.now() + (failure.retryAfterMs ?? 20_000));
      } else if (failure instanceof IngestionError && failure.retry !== "auto") throw failure;
      if (started) break;
    }
  }
  if (failure instanceof IngestionError) throw failure;
  throw quotaError(timeUntilOpen(models));
}

function toFailure(error: unknown): Error {
  if (error instanceof DailyLimitError || error instanceof IngestionError) return error;
  if (error instanceof Error && error.name === "TimeoutError") return new BusyError(error);
  return new IngestionError("התשובה נקטעה. אפשר לנסות שוב.", "auto", { cause: error });
}

async function* readStream(body: unknown, firstWaitMs: number, signal?: AbortSignal) {
  // One timer for the whole request, started again whenever something arrives.
  const silence = new AbortController();
  const tooSlow = () => silence.abort(new DOMException("No answer in time", "TimeoutError"));
  let timer = setTimeout(tooSlow, firstWaitMs);
  try {
    const { url, headers } = connection()!;
    const response = await fetch(`${url}/interactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, silence.signal]) : silence.signal,
    });
    if (!response.ok || !response.body) {
      throw failureIn(response.status, parseOrNull(await response.text())) ?? new BusyError(null);
    }
    let finished = false;
    for await (const data of serverSentEvents(response.body)) {
      const event = streamEventShape.safeParse(parseOrNull(data)).data;
      if (!event) continue;
      if (event.error) throw failureIn(500, event) ?? new BusyError(null);
      if (event.event_type === "step.delta" && event.delta?.type === "text" && event.delta.text) {
        clearTimeout(timer);
        timer = setTimeout(tooSlow, SILENCE_TIMEOUT_MS);
        yield event.delta.text;
      }
      if (event.event_type === "interaction.completed") {
        finished = event.interaction?.status === "completed";
        break;
      }
    }
    if (!finished) throw new Error("The answer ended before it was complete.");
  } finally {
    clearTimeout(timer);
  }
}

/** The `data` of every event in a text/event-stream. */
export async function* serverSentEvents(stream: ReadableStream<Uint8Array>) {
  let buffer = "";
  const decoder = new TextDecoder();
  // Leaving the loop early also closes the connection.
  for await (const bytes of stream as unknown as AsyncIterable<Uint8Array>) {
    buffer += decoder.decode(bytes, { stream: true });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop()!;
    for (const event of events) {
      const data = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");
      if (data) yield data;
    }
  }
}

/* ---------- Live voice ---------- */

/** Models that hold a spoken conversation. The second one is for when the first has no quota. */
export const LIVE_MODELS = ["gemini-3.8-live", "gemini-3.1-flash-live-preview"] as const;
const LIVE_PATH =
  "/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
/** The browser connects at once. A connection itself lasts about 10 minutes. */
const LIVE_START_MS = 90_000;
const LIVE_TOKEN_MS = 20 * 60_000;
const LIVE_TIMEOUT_MS = 15_000;

/**
 * An address for one live connection of a browser. The key stays on the server: the token in the
 * address works once, and only with exactly these settings, which the browser does not get to see.
 */
export async function createLiveConnection(setup: { model: string }) {
  const target = connection();
  if (!target) throw notConfigured();
  const at = (ms: number) => new Date(Date.now() + ms).toISOString();
  try {
    const response = await fetch(`${target.url}/auth_tokens`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...target.headers },
      body: JSON.stringify({
        uses: 1,
        newSessionExpireTime: at(LIVE_START_MS),
        expireTime: at(LIVE_TOKEN_MS),
        bidiGenerateContentSetup: setup,
      }),
      signal: AbortSignal.timeout(LIVE_TIMEOUT_MS),
    });
    const body = parseOrNull(await response.text());
    const failed = failureIn(response.status, body);
    if (failed) throw failed;
    const { name } = z.object({ name: z.string().min(1) }).parse(body);
    // Browser tests run against a stand-in, which GEMINI_BASE_URL names.
    const base = process.env.GEMINI_API_KEY && process.env.GEMINI_BASE_URL;
    const origin = new URL(base || DEFAULT_URL).origin.replace(/^http/, "ws");
    return { url: `${origin}${LIVE_PATH}?access_token=${name}`, model: setup.model };
  } catch (error) {
    throw toFailure(error);
  }
}

/* ---------- Embeddings ---------- */

const EMBEDDING_MODEL = "gemini-embedding-2";
/** The size of the vector columns in the database. */
export const EMBEDDING_SIZE = 768;
const EMBEDDING_TIMEOUT_MS = 20_000;

/** The model has no task setting: the text itself says whether it is a question or material. */
export const asQuestion = (text: string) => `task: question answering | query: ${text}`;
export const asMaterial = (title: string, text: string) => `title: ${title} | text: ${text}`;

const embeddingsShape = z.object({
  embeddings: z.array(z.object({ values: z.array(z.number()).length(EMBEDDING_SIZE) })),
});

/** Turns texts into vectors whose closeness shows how close their meanings are. */
export async function embedTexts(texts: string[], signal?: AbortSignal): Promise<number[][]> {
  if (!isAiConfigured()) throw notConfigured();
  const restsUntil = Math.max(
    dayLimit.get(EMBEDDING_MODEL) ?? 0,
    minuteLimit.get(EMBEDDING_MODEL) ?? 0,
  );
  if (restsUntil > Date.now()) {
    throw quotaError(restsUntil - Date.now());
  }
  const { url, headers } = connection()!;
  const timeout = AbortSignal.timeout(EMBEDDING_TIMEOUT_MS);
  try {
    const response = await fetch(`${url}/models/${EMBEDDING_MODEL}:batchEmbedContents`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({
        requests: texts.map((text) => ({
          model: `models/${EMBEDDING_MODEL}`,
          content: { parts: [{ text }] },
          output_dimensionality: EMBEDDING_SIZE,
        })),
      }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const body = parseOrNull(await response.text());
    const failed = failureIn(response.status, body);
    if (failed) throw failed;
    const { embeddings } = embeddingsShape.parse(body);
    if (embeddings.length !== texts.length) throw new Error("Some texts got no embedding.");
    return embeddings.map((embedding) => embedding.values);
  } catch (error) {
    signal?.throwIfAborted();
    const failure = toFailure(error);
    if (failure instanceof DailyLimitError) {
      dayLimit.set(EMBEDDING_MODEL, nextQuotaReset());
      throw quotaError(nextQuotaReset() - Date.now(), failure);
    }
    if (failure instanceof IngestionError && failure.reason === "quota") {
      minuteLimit.set(EMBEDDING_MODEL, Date.now() + (failure.retryAfterMs ?? 20_000));
    }
    throw failure;
  }
}

const errorShape = z.object({
  code: z.union([z.string(), z.number()]).optional(),
  message: z.string().optional(),
  status: z.string().optional(),
  details: z.array(z.record(z.string(), z.unknown())).optional(),
});

const BLOCKED = /safety|recitation|prohibited|blocklist|spii|blocked/i;

/** Google answers in two error formats: the API's own, and the general one of its gateway. */
export function failureIn(httpStatus: number, body: unknown): Error | null {
  const root = (Array.isArray(body) ? body[0] : body) as { error?: unknown } | null;
  const parsed = errorShape.safeParse(root?.error);
  if (httpStatus < 400 && !parsed.success) return null;

  const error = parsed.data ?? {};
  const cause = new Error(`Gemini ${httpStatus}: ${error.code ?? ""} ${error.message ?? ""}`);
  const details = JSON.stringify(error.details ?? []);
  const code = String(error.code ?? "");

  if (httpStatus === 429) {
    const message = error.message ?? "";
    if (code === "quota_exceeded" || /PerDay/i.test(details) || /per day/i.test(message)) {
      return new DailyLimitError(cause.message);
    }
    const seconds = Number(
      details.match(/"retryDelay":"([\d.]+)s"/)?.[1] ?? message.match(/retry in ([\d.]+)s/)?.[1],
    );
    return quotaError((seconds || 20) * 1000, cause);
  }
  if (httpStatus === 401 || httpStatus === 403 || details.includes("API_KEY_INVALID")) {
    return new IngestionError("מפתח ה־Gemini בשרת לא תקין או חסר הרשאה.", "manual", { cause });
  }
  if (BLOCKED.test(code)) {
    return new IngestionError("שירות ה־AI סירב לעבד את התוכן הזה.", "manual", {
      cause,
      reason: "blocked",
    });
  }
  if (httpStatus >= 400 && httpStatus < 500) {
    return new IngestionError("שירות ה־AI דחה את הבקשה.", "manual", { cause });
  }
  return new BusyError(cause);
}

/** Free daily quotas start again at midnight in California. */
export function nextQuotaReset(now = Date.now()) {
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const [hours, minutes, seconds] = ["hour", "minute", "second"].map((type) =>
    Number(time.find((part) => part.type === type)!.value),
  );
  // Two minutes extra, for clocks that differ.
  return now + (24 * 3600 - (hours * 3600 + minutes * 60 + seconds) + 120) * 1000;
}

/** Gemini knows part of JSON Schema: "a value or null" is written as a list of types. */
export function toGeminiSchema(schema: z.ZodType) {
  const convert = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(convert);
    if (typeof node !== "object" || node === null) return node;
    const { $schema, anyOf, minimum, maximum, ...rest } = node as Record<string, unknown>;
    void $schema;
    if (Array.isArray(anyOf) && anyOf.length === 2 && anyOf[1]?.type === "null") {
      const value = convert(anyOf[0]) as { type: string; enum?: unknown[] };
      return {
        ...value,
        ...rest,
        type: [value.type, "null"],
        ...(value.enum && { enum: [...value.enum, null] }),
      };
    }
    // zod writes the range of safe integers, which only adds noise.
    if (typeof minimum === "number" && minimum > Number.MIN_SAFE_INTEGER) rest.minimum = minimum;
    if (typeof maximum === "number" && maximum < Number.MAX_SAFE_INTEGER) rest.maximum = maximum;
    if (anyOf) rest.anyOf = convert(anyOf);
    return Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, convert(value)]));
  };
  return convert(z.toJSONSchema(schema));
}
