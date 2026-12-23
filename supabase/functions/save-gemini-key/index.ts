/**
 * Saves the Gemini API key without showing it to whoever carries it here.
 *
 * "start" creates a key pair and returns the public half. The owner's browser encrypts
 * the API key with it. "save" decrypts it here, tries it against Gemini and stores it in
 * Vault. Both need a one-time code that expires, and a successful save deletes the code,
 * so this endpoint is closed at all other times.
 */
import { changeSecrets, matchesStoredToken, readSecret } from "../_shared/vault.ts";

const CODE = "gemini_setup_code";
const PRIVATE_KEY = "gemini_setup_private_key";
const RSA = { name: "RSA-OAEP", hash: "SHA-256" };

Deno.serve(async (request) => {
  if (request.method !== "POST") return Response.json({ state: "closed" }, { status: 404 });
  if (!(await matchesStoredToken(CODE, request.headers.get("x-setup-code")))) {
    return Response.json({ state: "closed" }, { status: 403 });
  }
  const { action, encrypted } = await request.json();
  if (action === "start") return start();
  if (action === "save" && typeof encrypted === "string") {
    return Response.json({ state: await save(encrypted) });
  }
  return Response.json({ state: "bad_request" }, { status: 400 });
});

async function start() {
  const pair = await crypto.subtle.generateKey(
    { ...RSA, modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ["encrypt", "decrypt"],
  );
  const privateKey = await crypto.subtle.exportKey("jwk", pair.privateKey);
  await changeSecrets({ [PRIVATE_KEY]: JSON.stringify(privateKey) });
  return Response.json({ publicKey: await crypto.subtle.exportKey("jwk", pair.publicKey) });
}

async function save(encrypted: string) {
  let apiKey: string;
  try {
    const stored = JSON.parse((await readSecret(PRIVATE_KEY))!);
    const privateKey = await crypto.subtle.importKey("jwk", stored, RSA, false, ["decrypt"]);
    const bytes = Uint8Array.from(atob(encrypted), (char) => char.charCodeAt(0));
    apiKey = new TextDecoder().decode(await crypto.subtle.decrypt(RSA, privateKey, bytes)).trim();
  } catch {
    return "unreadable";
  }
  if (!/^[\w.-]{20,200}$/.test(apiKey)) return "invalid";

  const answer = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({ model: "gemini-3.5-flash-lite", input: "Answer: ok", store: false }),
  }).catch(() => null);
  if (!answer) return "unavailable";
  const text = await answer.text();
  if (answer.status === 401 || answer.status === 403 || text.includes("API_KEY_INVALID")) {
    return "invalid";
  }
  // 429 means that the key is right and its free quota is used up for now.
  if (!answer.ok && answer.status !== 429) return "unavailable";

  await changeSecrets({ gemini_api_key: apiKey }, [CODE, PRIVATE_KEY]);
  return answer.ok ? "saved" : "saved_quota";
}
