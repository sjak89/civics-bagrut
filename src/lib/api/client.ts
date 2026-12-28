export type ApiResult<T = unknown> =
  { ok: true; data: T } | { ok: false; status: number; code: string; message: string };

const SAVE_MS = 20_000;

/** Calls one of this app's API routes. Never throws; failures come back in Hebrew. */
export async function callApi<T = unknown>(
  path: string,
  {
    method = "POST",
    body = {},
  }: { method?: "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown } = {},
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      // Lets a save finish when the student leaves the page.
      keepalive: true,
      // These only save, so a connection that hangs is given up and the student is told.
      signal: method === "PUT" || method === "PATCH" ? AbortSignal.timeout(SAVE_MS) : undefined,
    });
    const payload = await response.json();
    if (response.ok) return { ok: true, data: payload.data as T };
    return { ok: false, status: response.status, ...payload.error };
  } catch {
    return {
      ok: false,
      status: 0,
      code: "network",
      message: "אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב.",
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
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok || !response.body) {
      const { error } = await response.json();
      return { ok: false, status: response.status, ...error };
    }
    for await (const event of readLines<Event>(response.body)) onEvent(event);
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
