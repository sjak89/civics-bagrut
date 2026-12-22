import { createHash, timingSafeEqual } from "node:crypto";

import { after, NextResponse } from "next/server";

import { env } from "@/lib/env";
import { runDocumentJobs } from "@/server/jobs/runner";

export const maxDuration = 300;

const digest = (value: string) => createHash("sha256").update(value).digest();

/** For the server itself and for a scheduler: continues the waiting documents. */
export { run as GET, run as POST };

async function run(request: Request) {
  const secret = env.jobsSecret;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return NextResponse.json({ error: { code: "unauthorized" } }, { status: 401 });
  }
  after(runDocumentJobs);
  return NextResponse.json({ data: null }, { status: 202 });
}
