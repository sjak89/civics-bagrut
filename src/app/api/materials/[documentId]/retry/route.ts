import { after } from "next/server";
import { z } from "zod";

import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { runDocumentJobs } from "@/server/jobs/runner";
import { requireOwnDocument } from "@/server/jobs/student-actions";

export const maxDuration = 300;

/** Continues a failed document from the step where it stopped. */
export const POST = privateRoute<z.ZodObject, { documentId: string }>(
  z.object({}),
  async ({ params, supabase }) => {
    const document = await requireOwnDocument(supabase, params.documentId);
    const [last] = await supabase
      .from("document_processing_jobs")
      .select("step, progress, status, can_retry")
      .eq("document_id", document.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .then(unwrap);
    if (last?.status !== "failed" || !last.can_retry) {
      throw new ApiError(409, "no_retry", "אי אפשר לנסות שוב לעבד את הקובץ הזה.");
    }

    const admin = createAdminClient();
    const { error } = await admin.from("document_processing_jobs").insert({
      document_id: document.id,
      user_id: document.user_id,
      step: last.step,
      progress: last.progress,
    });
    if (error && error.code !== "23505") throw new Error(error.message);
    unwrap(
      await admin
        .from("uploaded_documents")
        .update({ status: "pending" })
        .eq("id", document.id)
        .eq("status", "failed"),
    );
    after(runDocumentJobs);
  },
);
