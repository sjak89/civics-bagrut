import "server-only";

import { ApiError } from "@/lib/api/route";
import type { getSession } from "@/lib/auth/session";
import { unwrap } from "@/lib/supabase/result";
import type { LessonContent } from "@/types/domain";

type StudentClient = NonNullable<Awaited<ReturnType<typeof getSession>>>["supabase"];

/**
 * Loads the state of a lesson through the student's own client, so Row Level Security proves
 * that they may see it. Do this before every change that is made with the admin client.
 */
export async function requireLesson(supabase: StudentClient, lessonId: string) {
  const [lesson, source, stored] = await Promise.all([
    supabase.from("lessons").select("id, title").eq("id", lessonId).maybeSingle().then(unwrap),
    supabase
      .from("lesson_sources")
      .select("source_key")
      .eq("lesson_id", lessonId)
      .maybeSingle()
      .then(unwrap),
    supabase
      .from("lesson_contents")
      .select("status, content, is_starter, source_key, last_error, next_attempt_at, lease_until")
      .eq("lesson_id", lessonId)
      .maybeSingle()
      .then(unwrap),
  ]);
  if (!lesson) throw new ApiError(404, "not_found", "השיעור לא נמצא.");
  return {
    title: lesson.title,
    sourceKey: source?.source_key ?? null,
    stored: stored && { ...stored, content: stored.content as unknown as LessonContent | null },
  };
}
