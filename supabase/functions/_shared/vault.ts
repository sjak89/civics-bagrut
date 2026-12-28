import postgres from "npm:postgres@3.4.7";

/** Settings that only Edge Functions read. Vault keeps them encrypted in the database. */
export const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 1 });

export async function readSecret(name: string): Promise<string | null> {
  const [row] = await sql`
    select decrypted_secret as value from vault.decrypted_secrets where name = ${name}`;
  return row?.value ?? null;
}

/** Saves some secrets and removes others, all or nothing. */
export async function changeSecrets(save: Record<string, string>, remove: string[] = []) {
  await sql.begin(async (tx) => {
    for (const name of [...Object.keys(save), ...remove]) {
      await tx`delete from vault.secrets where name = ${name}`;
    }
    for (const [name, value] of Object.entries(save)) {
      await tx`select vault.create_secret(${value}, ${name})`;
    }
  });
}

export async function sha256(text: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Checks a token against a stored `{hash, expiresAt}`. Comparing hashes leaks no timing. */
export async function matchesStoredToken(name: string, token: string | null) {
  const stored = token && (await readSecret(name));
  if (!token || !stored) return false;
  const { hash, expiresAt } = JSON.parse(stored) as { hash: string; expiresAt: string };
  return (await sha256(token)) === hash && Date.now() < Date.parse(expiresAt);
}
