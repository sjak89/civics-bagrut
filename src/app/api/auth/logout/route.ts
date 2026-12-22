import { z } from "zod";

import { publicRoute } from "@/lib/api/route";
import { createClient } from "@/lib/supabase/server";

/** Signs out of this device only. The cookies are cleared even if Supabase is unreachable. */
export const POST = publicRoute(z.object({}), async () => {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("Sign out", error.code, error.message);
});
