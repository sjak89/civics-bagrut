import { routes } from "@/config/navigation";
import { reportSave } from "@/lib/api/saves";

export type ApiResult<T = unknown> =
  { ok: true; data: T } | { ok: false; status: number; code: string; message: string };

/** For a request that only reads and saves. */
export const SAVE_MS = 20_000;
/** Longer than any request in which the AI writes, so the student never waits for nothing. */
const LONGEST_MS = 130_000;

/** The session ended: the student signs in and comes back to the same page. */
export function signInAgain(status: number) {
  const { pathname, search } = window.location;
  if (status !== 401 || pathname === routes.login) return;
  const login = new URL(routes.login, window.location.href);
  login.searchParams.set("next", pathname + search);
  window.location.assign(login);
}

/** Calls one of this app's API routes. Never throws; failures come back in Hebrew. */
export async function callApi<T = unknown>(
  path: string,
  {
    method = "POST",
    body = {},
    // A connection that hangs is given up, and the student is told.
    timeoutMs = method === "POST" ? LONGEST_MS : SAVE_MS,
  }: {
    method?: "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    /** Gives up after this time, for a request that somebody waits for. */
    timeoutMs?: number;
  } = {},
): Promise<ApiResult<T>> {
  const from = window.location.pathname;
  try {
    const response = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      // Lets a save finish when the student leaves the page.
      keepalive: true,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const payload = await response.json();
    if (response.ok) {
      reportSave(path, from);
      return { ok: true, data: payload.data as T };
    }
    if (payload.error.code === "unauthorized") signInAgain(response.status);
    return { ok: false, status: response.status, ...payload.error };
  } catch (error) {
    const isSlow = error instanceof DOMException && error.name === "TimeoutError";
    return {
      ok: false,
      status: 0,
      code: isSlow ? "slow" : "network",
      message: isSlow
        ? "החיבור איטי מדי כרגע. אפשר לנסות שוב."
        : "אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב.",
    };
  }
}

/** Asks for an answer that arrives in pieces. An answer that breaks off is not `ok`. */
export async function callStream<Event>(
  path: string,
  body: unknown,
  onEvent: (event: Event) => void,
  signal: AbortSignal,
): Promise<ApiResult<null>> {
  const from = window.location.pathname;
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok || !response.body) {
      const { error } = await response.json();
      signInAgain(response.status);
      return { ok: false, status: response.status, ...error };
    }
    for await (const event of readLines<Event>(response.body)) onEvent(event);
    reportSave(path, from);
    return { ok: true, data: null };
  } catch {
    return {
      ok: false,
      status: 0,
      code: signal.aborted ? "slow" : "network",
      message: signal.aborted
        ? "זה לוקח יותר מדי זמן. אפשר לנסות שוב."
        : "אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב.",
    };
  }
}

/** The JSON value on each line of a stream. */
export async function* readLines<Event>(stream: ReadableStream<Uint8Array>): AsyncGenerator<Event> {
  // Safari cannot loop over a stream directly.
  const reader = stream.pipeThrough(new TextDecoderStream() as never).getReader() as never as {
    read(): Promise<{ done: boolean; value?: string }>;
  };
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) if (line) yield JSON.parse(line) as Event;
  }
}
