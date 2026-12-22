import "server-only";

import { z } from "zod";

import { ApiError } from "@/lib/api/route";
import type { getSession } from "@/lib/auth/session";
import { unwrap } from "@/lib/supabase/result";

type StudentClient = NonNullable<Awaited<ReturnType<typeof getSession>>>["supabase"];

/**
 * Loads a document through the student's own client, so Row Level Security proves that it is
 * theirs. Do this before every change that is made with the admin client.
 */
export async function requireOwnDocument(supabase: StudentClient, documentId: string) {
  const document = z.uuid().safeParse(documentId).success
    ? await supabase
        .from("uploaded_documents")
        .select("id, user_id, status, storage_path, size_bytes, uploaded_at")
        .eq("id", documentId)
        .maybeSingle()
        .then(unwrap)
    : null;
  if (!document) throw new ApiError(404, "not_found", "הקובץ לא נמצא.");
  return document;
}
