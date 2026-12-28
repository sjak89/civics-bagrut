import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { addStarterMaterial } from "@/server/starter/add";

/** Adds the starter material to an account that does not have it. */
export const POST = privateRoute(z.object({}), async ({ userId }) => {
  await addStarterMaterial(userId);
});
