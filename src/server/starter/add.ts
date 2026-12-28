import "server-only";

import { after } from "next/server";

import type { Json } from "@/lib/supabase/database.types";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { DOCUMENTS_BUCKET } from "@/server/jobs/process-document";

import { buildStarterMaterial } from "./build";

/**
 * Gives a student the starter material. Lessons that already have material of the student's own
 * stay as they are. Returns false when the student has it already.
 */
export async function addStarterMaterial(userId: string): Promise<boolean> {
  const db = createAdminClient();
  const lessons = unwrap(
    await db
      .from("lessons")
      .select("id, title, chapter_id, chapter:curriculum_chapters(title)")
      .is("owner_id", null)
      .eq("is_published", true),
  );
  const { material, text, storagePath } = buildStarterMaterial(
    userId,
    lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      chapterId: lesson.chapter_id,
      chapterTitle: lesson.chapter.title,
    })),
  );
  const added = unwrap(
    await db.rpc("add_starter_material", {
      p_user_id: userId,
      p_material: material as unknown as Json,
    }),
  );
  if (!added) return false;
  // Only the button that opens the original file needs it, so the student does not wait for it.
  after(async () => {
    const { error } = await db.storage
      .from(DOCUMENTS_BUCKET)
      .upload(storagePath, new Blob([text], { type: "text/plain" }), { contentType: "text/plain" });
    if (error) console.error("The file of the starter material was not saved", error);
    const cards = await db.rpc("refresh_practice_material", { p_user_id: userId });
    if (cards.error) console.error("The cards of the starter material were not made", cards.error);
  });
  return true;
}
