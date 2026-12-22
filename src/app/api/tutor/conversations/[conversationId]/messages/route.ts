import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";
import { services } from "@/services";

/** The messages of one conversation. A POST like every private route, which checks its origin. */
export const POST = privateRoute<z.ZodObject, { conversationId: string }>(
  z.object({}),
  async ({ params }) => {
    const messages = await services.tutor.getMessages(params.conversationId);
    if (!messages) throw new ApiError(404, "not_found", "השיחה לא נמצאה. אולי היא נמחקה.");
    return messages;
  },
);
