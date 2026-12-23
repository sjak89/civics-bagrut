/**
 * Passes requests of our own server on to Gemini and adds the API key, which is kept in
 * Vault and never leaves this function. Students cannot call it: it accepts only the
 * project's secret key, or a short-lived token for development.
 */
import { matchesStoredToken, readSecret, sha256 } from "../_shared/vault.ts";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta";
/**
 * Writing answers, turning study material into vectors for the semantic search, and one-time
 * tokens with which a browser holds one spoken examination.
 */
const ALLOWED = ["/interactions", "/models/gemini-embedding-2:batchEmbedContents", "/auth_tokens"];

let apiKey: string | null = null;

Deno.serve(async (request) => {
  const { pathname } = new URL(request.url);
  const path = ALLOWED.find((allowed) => pathname.endsWith(allowed));
  if (request.method !== "POST" || !path) {
    return failure(404, "not_found");
  }
  if (!(await isOurServer(request.headers.get("apikey")))) return failure(403, "forbidden");

  apiKey ??= await readSecret("gemini_api_key");
  if (!apiKey) return failure(403, "key_missing");

  const answer = await fetch(`${GEMINI_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: request.body,
    signal: request.signal,
  });
  // Read a replaced key again next time.
  if (answer.status >= 400) apiKey = null;
  return new Response(answer.body, {
    status: answer.status,
    headers: { "Content-Type": answer.headers.get("Content-Type") ?? "application/json" },
  });
});

async function isOurServer(key: string | null) {
  if (!key) return false;
  const secretKeys = Object.values<string>(
    JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"),
  );
  const hash = await sha256(key);
  for (const secretKey of secretKeys) {
    if ((await sha256(secretKey)) === hash) return true;
  }
  return matchesStoredToken("ai_gateway_dev_token", key);
}

function failure(status: number, code: string) {
  return Response.json({ error: { code } }, { status });
}
