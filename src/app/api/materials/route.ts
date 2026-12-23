import { z } from "zod";

import { MAX_DOCUMENTS, fileTypeOf, validateFile } from "@/features/materials/file-rules";
import { ApiError, privateRoute } from "@/lib/api/route";
import { unwrap } from "@/lib/supabase/result";
import { DOCUMENTS_BUCKET } from "@/server/jobs/process-document";

const HOUR = 3_600_000;

const schema = z.object({
  fileName: z.string().trim().min(1).max(255, "שם הקובץ ארוך מדי."),
  sizeBytes: z.number().int().nonnegative(),
});

/** Registers a file and returns a one-time address that the browser sends it to. */
export const POST = privateRoute(schema, async ({ input, supabase, userId }) => {
  const problem = validateFile({ name: input.fileName, size: input.sizeBytes });
  if (problem) throw new ApiError(400, "invalid_file", problem);

  // Uploads that were never finished. Their upload address has expired by now.
  unwrap(
    await supabase
      .from("uploaded_documents")
      .delete()
      .is("uploaded_at", null)
      .lt("created_at", new Date(Date.now() - 3 * HOUR).toISOString()),
  );
  const { count, error } = await supabase
    .from("uploaded_documents")
    .select("id", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  if ((count ?? 0) >= MAX_DOCUMENTS) {
    throw new ApiError(409, "too_many", `אפשר לשמור עד ${MAX_DOCUMENTS} קבצים. כדאי למחוק ישנים.`);
  }

  const { extension, mimeType } = fileTypeOf(input.fileName)!;
  const id = crypto.randomUUID();
  const path = `${userId}/${id}.${extension}`;
  unwrap(
    await supabase.from("uploaded_documents").insert({
      id,
      user_id: userId,
      file_name: input.fileName,
      mime_type: mimeType,
      size_bytes: input.sizeBytes,
      storage_path: path,
    }),
  );
  const upload = unwrap(await supabase.storage.from(DOCUMENTS_BUCKET).createSignedUploadUrl(path));
  return { id, uploadUrl: upload.signedUrl, mimeType };
});
