import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";
import { env } from "@/lib/env";

const endpoint = z.url({ protocol: /^https$/ }).max(1000);

/** The key never changes, so each server asks for it once. */
let publicKey: string | null = null;

async function readPublicKey() {
  if (publicKey) return publicKey;
  const answer = await fetch(`${env.supabaseUrl}/functions/v1/study-reminder`, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!answer?.ok) {
    throw new ApiError(503, "unavailable", "התזכורות לא זמינות כרגע. אפשר לנסות שוב מאוחר יותר.");
  }
  publicKey = ((await answer.json()) as { publicKey: string }).publicKey;
  return publicKey;
}

/** What is saved for this device, and the key with which it can subscribe. */
export const POST = privateRoute(
  z.strictObject({ endpoint: endpoint.nullable() }),
  async ({ input, supabase }) => {
    const [key, saved] = await Promise.all([
      readPublicKey(),
      input.endpoint
        ? supabase
            .from("study_reminders")
            .select("remind_at")
            .eq("endpoint", input.endpoint)
            .maybeSingle()
        : null,
    ]);
    if (saved?.error) throw saved.error;
    return { publicKey: key, time: saved?.data?.remind_at.slice(0, 5) ?? null };
  },
);

export const PUT = privateRoute(
  z.strictObject({
    endpoint,
    keys: z.strictObject({ p256dh: z.string().max(200), auth: z.string().max(100) }),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "השעה לא תקינה."),
  }),
  async ({ input, supabase }) => {
    const { error } = await supabase.rpc("save_study_reminder", {
      p_endpoint: input.endpoint,
      p_p256dh: input.keys.p256dh,
      p_auth: input.keys.auth,
      p_remind_at: input.time,
    });
    if (error?.code === "23514") {
      throw new ApiError(400, "unknown_service", "הדפדפן הזה לא מתאים לתזכורות.");
    }
    if (error) throw error;
  },
);

export const DELETE = privateRoute(z.strictObject({ endpoint }), async ({ input, supabase }) => {
  const { error } = await supabase.from("study_reminders").delete().eq("endpoint", input.endpoint);
  if (error) throw error;
});
