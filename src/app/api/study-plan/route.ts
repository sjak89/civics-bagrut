import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { services } from "@/services";

/** Makes the rest of today's plan again, from what is known now. */
export const POST = privateRoute(z.object({}), async () => ({
  open: await services.analytics.renewPlan(),
}));
