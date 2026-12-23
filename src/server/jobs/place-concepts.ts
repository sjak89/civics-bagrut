import "server-only";

import type { AdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unwrap } from "@/lib/supabase/result";
import type { AskAi } from "@/server/ai/client";
import { planLessons } from "@/server/lessons/plan";

const SAMPLE_LENGTH = 160;

/**
 * Gives every concept that has no lesson yet a place in the course. Concepts that already have
 * one stay there, so the lessons a student knows do not move when they add a document.
 */
export async function placeNewConcepts({
  db,
  ask,
  userId,
  signal,
}: {
  db: AdminClient;
  ask: AskAi;
  userId: string;
  signal?: AbortSignal;
}) {
  const [concepts, places, chapters] = await Promise.all([
    fetchAll((from, to) =>
      db
        .from("knowledge_concepts")
        .select("id, name, chapter_id, facts:document_facts(statement)")
        .eq("user_id", userId)
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    fetchAll((from, to) =>
      db
        .from("lesson_concepts")
        .select("concept_id, lesson_id")
        .eq("user_id", userId)
        .order("concept_id")
        .range(from, to),
    ),
    db
      .from("curriculum_chapters")
      .select("id, title, owner_id, lessons(id, title, owner_id)")
      .or(`owner_id.is.null,owner_id.eq.${userId}`)
      .eq("is_published", true)
      .order("owner_id", { nullsFirst: true })
      .order("position")
      .order("position", { referencedTable: "lessons" })
      .then(unwrap),
  ]);
  const placed = new Set(places.map((place) => place.concept_id));
  const waiting = concepts.filter((item) => !placed.has(item.id) && item.facts.length > 0);
  if (waiting.length === 0) return;

  const plan = await planLessons(
    chapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      isOwn: chapter.owner_id !== null,
      lessons: chapter.lessons
        .filter((lesson) => lesson.owner_id === null || lesson.owner_id === userId)
        .map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          isOwn: lesson.owner_id !== null,
          conceptCount: places.filter((place) => place.lesson_id === lesson.id).length,
        })),
    })),
    waiting.map((concept) => ({
      id: concept.id,
      name: concept.name,
      chapterId: concept.chapter_id,
      sample: concept.facts[0].statement.slice(0, SAMPLE_LENGTH),
    })),
    ask,
    signal,
  );
  const { error } = await db.rpc("save_lesson_plan", {
    p_user_id: userId,
    p_chapters: plan.chapters,
    p_lessons: plan.lessons,
    p_concepts: plan.concepts,
  });
  if (error) throw new Error(error.message);
}
