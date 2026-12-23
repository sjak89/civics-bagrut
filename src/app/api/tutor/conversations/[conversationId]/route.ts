import { z } from "zod";

import { renameSchema } from "@/features/tutor/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { unwrap } from "@/lib/supabase/result";

type Params = { conversationId: string };

const notFound = () => new ApiError(404, "not_found", "השיחה לא נמצאה. אולי היא נמחקה.");
const isId = (value: string) => z.uuid().safeParse(value).success;

/** Row Level Security limits both to the student's own conversations. */
export const PATCH = privateRoute<typeof renameSchema, Params>(
  renameSchema,
  async ({ input, params, supabase }) => {
    if (!isId(params.conversationId)) throw notFound();
    const rows = unwrap(
      await supabase
        .from("tutor_conversations")
        .update({ title: input.title })
        .eq("id", params.conversationId)
        .select("id"),
    );
    if (rows.length === 0) throw notFound();
  },
);

export const DELETE = privateRoute<z.ZodObject, Params>(
  z.object({}),
  async ({ params, supabase }) => {
    if (!isId(params.conversationId)) throw notFound();
    unwrap(await supabase.from("tutor_conversations").delete().eq("id", params.conversationId));
  },
);
