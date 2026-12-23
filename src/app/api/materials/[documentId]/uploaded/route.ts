import { after } from "next/server";
import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { DOCUMENTS_BUCKET } from "@/server/jobs/process-document";
import { runDocumentJobs } from "@/server/jobs/runner";
import { requireOwnDocument } from "@/server/jobs/student-actions";

export const maxDuration = 300;

/** The browser says that the file arrived. Checks that it did, and starts the processing. */
export const POST = privateRoute<z.ZodObject, { documentId: string }>(
  z.object({}),
  async ({ params, supabase }) => {
    const document = await requireOwnDocument(supabase, params.documentId);
    if (document.uploaded_at) return;

    const { data: file } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .info(document.storage_path);
    if (!file?.size) throw new ApiError(409, "not_uploaded", "הקובץ לא הגיע לשרת. כדאי לנסות שוב.");

    const admin = createAdminClient();
    unwrap(
      await admin
        .from("uploaded_documents")
        .update({ uploaded_at: new Date().toISOString(), size_bytes: file.size })
        .eq("id", document.id),
    );
    const { error } = await admin
      .from("document_processing_jobs")
      .insert({ document_id: document.id, user_id: document.user_id });
    // 23505: a second request already added the job.
    if (error && error.code !== "23505") throw new Error(error.message);
    after(runDocumentJobs);
  },
);
