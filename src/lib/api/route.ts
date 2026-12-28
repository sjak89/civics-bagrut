import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";

import { getSession } from "@/lib/auth/session";

const MAX_BODY_BYTES = 64 * 1024;

/** An error whose message is safe to show to the student. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

interface Context<Input, Params> {
  input: Input;
  params: Params;
}

/** An endpoint that anyone may call, such as login. */
export function publicRoute<S extends z.ZodType>(
  schema: S,
  handler: (context: Context<z.output<S>, unknown>) => Promise<unknown>,
) {
  return (request: NextRequest) =>
    respond(async () => {
      assertSameOrigin(request);
      return handler({ input: await parseBody(request, schema), params: undefined });
    });
}

/** An endpoint for signed-in students. The handler gets a client that is bound to them. */
export function privateRoute<S extends z.ZodType, Params = unknown>(
  schema: S,
  handler: (context: Context<z.output<S>, Params> & Session) => Promise<unknown>,
) {
  return (request: NextRequest, context: { params: Promise<Params> }) =>
    respond(async () => {
      assertSameOrigin(request);
      const session = await getSession();
      if (!session) throw new ApiError(401, "unauthorized", "החיבור הסתיים. צריך להתחבר מחדש.");
      const input = await parseBody(request, schema);
      return handler({ ...session, input, params: await context.params });
    });
}

/**
 * An endpoint for signed-in students that sends its answer in pieces, one JSON value on each
 * line. What fails before the first piece is answered like in `privateRoute`. The handler gets
 * a signal that aborts when the student stops the answer or closes the page.
 */
export function privateStream<S extends z.ZodType, Event, Params = unknown>(
  schema: S,
  handler: (
    context: Context<z.output<S>, Params> & { signal: AbortSignal } & Session,
  ) => Promise<AsyncIterable<Event>>,
) {
  return async (request: NextRequest, route: { params: Promise<Params> }) => {
    const gone = new AbortController();
    request.signal.addEventListener("abort", () => gone.abort(), { once: true });
    let events: AsyncIterable<Event>;
    try {
      assertSameOrigin(request);
      const session = await getSession();
      if (!session) throw new ApiError(401, "unauthorized", "החיבור הסתיים. צריך להתחבר מחדש.");
      const input = await parseBody(request, schema);
      const params = await route.params;
      events = await handler({ ...session, input, params, signal: gone.signal });
    } catch (error) {
      return failed(error);
    }
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const event of events) {
            // After the student left there is nobody to send to, but the handler still finishes.
            if (gone.signal.aborted) continue;
            controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
          }
          if (!gone.signal.aborted) controller.close();
        } catch (error) {
          if (!gone.signal.aborted) controller.error(error);
          else console.error("A stopped answer was not saved", error);
        }
      },
      cancel: () => gone.abort(),
    });
    return new Response(body, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        // Compression and proxies would hold the pieces back.
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  };
}

/**
 * Waits for the first piece, so that a failure before it gets its own status and message.
 * Later pieces follow when they are ready.
 */
export async function afterFirst<T>(events: AsyncGenerator<T>): Promise<AsyncIterable<T>> {
  const first = await events.next();
  return (async function* () {
    if (first.done) return;
    yield first.value;
    yield* events;
  })();
}

async function respond(run: () => Promise<unknown>) {
  try {
    const data = (await run()) ?? null;
    return NextResponse.json({ data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failed(error);
  }
}

function failed(error: unknown) {
  const known =
    error instanceof ApiError
      ? error
      : new ApiError(500, "internal", "משהו השתבש אצלנו. אפשר לנסות שוב.");
  if (known !== error) console.error(error);
  return NextResponse.json(
    { error: { code: known.code, message: known.message } },
    { status: known.status, headers: { "Cache-Control": "no-store" } },
  );
}

/** Blocks requests that another website sends with the student's cookies. */
function assertSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = origin && new URL(origin).host;
  } catch {}
  if (!originHost || originHost !== host) {
    throw new ApiError(403, "bad_origin", "הבקשה נחסמה.");
  }
}

async function parseBody<S extends z.ZodType>(request: NextRequest, schema: S) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new ApiError(415, "unsupported_type", "הבקשה לא תקינה.");
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    throw new ApiError(413, "too_large", "התוכן ארוך מדי.");
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new ApiError(413, "too_large", "התוכן ארוך מדי.");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ApiError(400, "invalid_json", "הבקשה לא תקינה.");
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new ApiError(400, "invalid_input", hebrewIssue(result.error) ?? "הבקשה לא תקינה.");
  }
  return result.data;
}

/** Our own schema messages are in Hebrew; zod's built-in ones are not shown. */
function hebrewIssue(error: z.ZodError) {
  return error.issues.map((issue) => issue.message).find((message) => /[א-ת]/.test(message));
}
