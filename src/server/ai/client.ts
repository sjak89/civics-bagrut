import "server-only";

import { z } from "zod";

import { env } from "@/lib/env";
import { IngestionError } from "@/server/ingestion/types";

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
  },
} as const satisfies Record<string, { models: readonly string[]; thinking: string }>;

export type AiTask = keyof typeof TASKS;

const DEFAULT_URL = "https://generativelanguage.googleapis.com/v1beta";
/** The Edge Function has 150 seconds for one request. */
const REQUEST_TIMEOUT_MS = 140_000;
/** An overloaded model may not answer at all, so it gets less time while there is another. */
const FIRST_MODELS_TIMEOUT_MS = 75_000;
/** The same for a student who is waiting. Their answers normally take 3 to 8 seconds. */
const FIRST_TUTOR_TIMEOUT_MS = 15_000;
/** How long one call may wait for the per-minute limit before it gives up for now. */
const MAX_WAIT_MS = 90_000;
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

/** Models that are resting, until this time. Shared by all requests of this server. */
const minuteLimit = new Map<string, number>();
const dayLimit = new Map<string, number>();
const busyUntil = new Map<string, number>();

export const askAi: AskAi = async (request) => {
  if (!isAiConfigured()) {
    throw new IngestionError("ניתוח ה־AI עדיין לא הופעל: חסר מפתח Gemini בשרת.", "manual");
  }
  const giveUpAt = Date.now() + MAX_WAIT_MS;
  const { models } = TASKS[request.task];
  const open = models.filter((model) => (dayLimit.get(model) ?? 0) <= Date.now());
  // Overloaded models are asked last.
  open.sort((a, b) => Number(isBusy(a)) - Number(isBusy(b)));
  let busy: BusyError | null = null;
  for (const model of open) {
    const firstTimeoutMs =
      request.task === "tutor" ? FIRST_TUTOR_TIMEOUT_MS : FIRST_MODELS_TIMEOUT_MS;
    const timeoutMs = model === open.at(-1) ? REQUEST_TIMEOUT_MS : firstTimeoutMs;
    try {
      return await askModel(model, request, giveUpAt, timeoutMs);
    } catch (error) {
      if (error instanceof DailyLimitError) {
        dayLimit.set(model, nextQuotaReset());
      } else if (error instanceof BusyError) {
        busyUntil.set(model, Date.now() + BUSY_REST_MS);
        busy = error;
      } else {
        throw error;
      }
    }
  }
  if (busy) throw busy;
  throw new IngestionError(
    "נגמרה המכסה היומית החינמית של ה־AI. הניתוח ימשיך כשהיא תתחדש.",
    "auto",
    {
      reason: "quota",
      retryAfterMs: Math.min(...models.map((model) => dayLimit.get(model)!)) - Date.now(),
    },
  );
};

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
      throw new IngestionError("יש כרגע עומס בשירות ה־AI החינמי.", "auto", {
        reason: "quota",
        retryAfterMs: wait,
      });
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
      system_instruction: `${request.instructions}\n\nIn Hebrew abbreviations write ״ and never ", as in ע״י.`,
      input: [
        { type: "text", text: withHebrewQuotes(request.text) },
        ...(request.images ?? []).map((image) => {
          const [, mime_type, data] = image.match(/^data:([^;]*);base64,(.*)$/) ?? [];
          return { type: "image", mime_type, data, resolution: "high" };
        }),
      ],
      generation_config: { thinking_level: TASKS[request.task].thinking },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: toGeminiSchema(request.schema),
      },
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
    return new IngestionError("יש כרגע עומס בשירות ה־AI החינמי.", "auto", {
      cause,
      reason: "quota",
      retryAfterMs: (seconds || 20) * 1000,
    });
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
