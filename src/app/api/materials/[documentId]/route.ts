import { after } from "next/server";
import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { unwrap } from "@/lib/supabase/result";
import { DOCUMENTS_BUCKET } from "@/server/jobs/process-document";
import { refreshKnowledge } from "@/server/jobs/runner";
import { requireOwnDocument } from "@/server/jobs/student-actions";

export const maxDuration = 300;

/** Deletes a document, its file and what was learned only from it. */
export const DELETE = privateRoute<z.ZodObject, { documentId: string }>(
  z.object({}),
  async ({ params, supabase, userId }) => {
    const document = await requireOwnDocument(supabase, params.documentId);
    unwrap(await supabase.storage.from(DOCUMENTS_BUCKET).remove([document.storage_path]));
    unwrap(await supabase.from("uploaded_documents").delete().eq("id", document.id));
    after(() => refreshKnowledge(userId));
  },
);
