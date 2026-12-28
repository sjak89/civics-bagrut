/**
 * Sends the daily reminders to study through the push services of the phones, which are free.
 *
 * GET returns the public key with which a browser subscribes. The first GET also creates the keys
 * and saves them in Vault with the address of this function, so there is nothing to set up.
 * POST sends the reminders whose time has come. Only the database calls it, once a minute at
 * most, with a token from Vault.
 */
import {
  ApplicationServer,
  exportApplicationServerKey,
  exportVapidKeys,
  generateVapidKeys,
  importVapidKeys,
  PushMessageError,
  Urgency,
} from "jsr:@negrel/webpush@0.5.0";

import { readSecret, sha256, sql } from "../_shared/vault.ts";

const KEYS = "study_reminder_keys";
/** The push services want to know whom to turn to when something is wrong. */
const CONTACT = "https://civics-bagrut.vercel.app";
const MESSAGE = JSON.stringify({
  title: "הגיע הזמן ללמוד",
  body: "כמה דקות של אזרחות עכשיו, ואתם צעד אחד קרובים יותר לבגרות.",
});
/** A phone that is off gets the reminder if it wakes up within this time. */
const KEEP_SECONDS = 2 * 60 * 60;

interface Reminder {
  endpoint: string;
  p256dh: string;
  auth: string;
}

Deno.serve(async (request) => {
  if (request.method === "GET") {
    return Response.json({ publicKey: await exportApplicationServerKey(await loadKeys()) });
  }
  const token = await readSecret("study_reminder_token");
  const given = request.headers.get("x-reminder-token");
  if (!token || !given || (await sha256(given)) !== (await sha256(token))) {
    return Response.json({ error: { code: "forbidden" } }, { status: 403 });
  }

  const reminders = await sql<Reminder[]>`select * from private.claim_study_reminders()`;
  if (reminders.length === 0) return Response.json({ sent: 0 });
  const server = await ApplicationServer.new({
    contactInformation: CONTACT,
    vapidKeys: await loadKeys(),
  });
  const results = await Promise.all(reminders.map((reminder) => send(server, reminder)));
  return Response.json({ sent: results.filter(Boolean).length });
});

async function send(server: ApplicationServer, { endpoint, p256dh, auth }: Reminder) {
  try {
    const device = server.subscribe({ endpoint, keys: { p256dh, auth } });
    await device.pushTextMessage(MESSAGE, { urgency: Urgency.High, ttl: KEEP_SECONDS });
    return true;
  } catch (error) {
    const status = error instanceof PushMessageError ? error.response.status : 0;
    if (status === 404 || status === 410) {
      // The app was removed from the phone, or its notifications were turned off.
      await sql`delete from public.study_reminders where endpoint = ${endpoint}`;
      return false;
    }
    const detail = error instanceof PushMessageError ? await error.response.text() : String(error);
    console.error(`${new URL(endpoint).host} answered ${status}: ${detail}`);
    // The next minute tries again, until half an hour has passed.
    await sql`update public.study_reminders set last_sent_on = null where endpoint = ${endpoint}`;
    return false;
  }
}

/** The keys that identify this app to the push services. Every subscription depends on them. */
async function loadKeys() {
  const stored = (await readSecret(KEYS)) ?? (await createKeys());
  return importVapidKeys(JSON.parse(stored));
}

async function createKeys() {
  const created = JSON.stringify(
    await exportVapidKeys(await generateVapidKeys({ extractable: true })),
  );
  const address = `${Deno.env.get("SUPABASE_URL")}/functions/v1/study-reminder`;
  return await sql.begin(async (tx) => {
    // Two first requests at the same time must end with the same keys.
    await tx`select pg_advisory_xact_lock(hashtext(${KEYS}))`;
    const [row] = await tx`
      select decrypted_secret as value from vault.decrypted_secrets where name = ${KEYS}`;
    if (row) return row.value as string;
    await tx`select vault.create_secret(${created}, ${KEYS})`;
    await tx`select vault.create_secret(${address}, 'study_reminder_url')`;
    return created;
  });
}
