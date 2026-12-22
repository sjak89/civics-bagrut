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

async function respond(run: () => Promise<unknown>) {
  try {
    const data = (await run()) ?? null;
    return NextResponse.json({ data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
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
