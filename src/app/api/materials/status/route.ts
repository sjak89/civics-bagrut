import { after } from "next/server";
import { z } from "zod";

import { privateRoute } from "@/lib/api/route";
import { unwrap } from "@/lib/supabase/result";
import { runDocumentJobs } from "@/server/jobs/runner";
import { services } from "@/services";

export const maxDuration = 300;

/** The state of the student's documents. Also restarts work that stopped in the middle. */
export const POST = privateRoute(z.object({}), async ({ supabase }) => {
  const now = new Date().toISOString();
  const [documents, waiting] = await Promise.all([
    services.materials.getDocuments(),
    supabase
      .from("document_processing_jobs")
      .select("id")
      .in("status", ["pending", "processing"])
      .lte("next_attempt_at", now)
      .or(`lease_until.is.null,lease_until.lt.${now}`)
      .limit(1)
      .then(unwrap),
  ]);
  if (waiting.length > 0) after(runDocumentJobs);
  return documents;
});
