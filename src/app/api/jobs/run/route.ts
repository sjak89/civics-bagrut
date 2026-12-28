import { createHash, timingSafeEqual } from "node:crypto";

import { after, NextResponse } from "next/server";

import { env } from "@/lib/env";
import { runDocumentJobs } from "@/server/jobs/runner";
import { prepareReadyFilms } from "@/server/lessons/films";

export const maxDuration = 300;

/** No new film starts later, so that it can end within the time limit. */
const FILMS_RUN_MS = 210_000;

const digest = (value: string) => createHash("sha256").update(value).digest();

/** For the server itself and for a scheduler: continues the waiting documents. */
export { run as GET, run as POST };

async function run(request: Request) {
  const secret = env.jobsSecret;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return NextResponse.json({ error: { code: "unauthorized" } }, { status: 401 });
  }
  const stopAt = Date.now() + FILMS_RUN_MS;
  after(async () => {
    await runDocumentJobs();
    await prepareReadyFilms(stopAt);
  });
  return NextResponse.json({ data: null }, { status: 202 });
}
