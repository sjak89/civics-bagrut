import { z } from "zod";

import { privateRoute } from "@/lib/api/route";

/** A heartbeat from an open, active study page. The database caps what it can add. */
export const POST = privateRoute(
  z.object({ seconds: z.int().min(1).max(120) }),
  async ({ input, supabase }) => {
    const { error } = await supabase.rpc("record_study_time", { p_seconds: input.seconds });
    if (error) throw error;
  },
);
