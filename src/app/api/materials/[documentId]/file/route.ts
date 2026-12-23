import { NextResponse } from "next/server";

import { ApiError } from "@/lib/api/route";
import { getSession } from "@/lib/auth/session";
import { unwrap } from "@/lib/supabase/result";
import { DOCUMENTS_BUCKET } from "@/server/jobs/process-document";
import { requireOwnDocument } from "@/server/jobs/student-actions";

/** Opens the original file through an address that works for one minute. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const session = await getSession();
  if (!session) return new NextResponse("צריך להתחבר.", { status: 401 });
  try {
    const { documentId } = await params;
    const document = await requireOwnDocument(session.supabase, documentId);
    const { signedUrl } = unwrap(
      await session.supabase.storage
        .from(DOCUMENTS_BUCKET)
        .createSignedUrl(document.storage_path, 60),
    );
    return NextResponse.redirect(signedUrl, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (!(error instanceof ApiError)) console.error(error);
    const status = error instanceof ApiError ? error.status : 500;
    return new NextResponse("לא הצלחנו לפתוח את הקובץ.", {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
