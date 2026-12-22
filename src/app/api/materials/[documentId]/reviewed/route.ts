import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { requireOwnDocument } from "@/server/jobs/student-actions";

/** The student looked at what needed checking. */
export const POST = privateRoute<z.ZodObject, { documentId: string }>(
  z.object({}),
  async ({ params, supabase }) => {
    const document = await requireOwnDocument(supabase, params.documentId);
    unwrap(
      await createAdminClient()
        .from("uploaded_documents")
        .update({ status: "completed" })
        .eq("id", document.id)
        .eq("status", "needs_review"),
    );
  },
);
