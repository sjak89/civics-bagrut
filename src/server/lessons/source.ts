import "server-only";

import type { AdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unwrap } from "@/lib/supabase/result";

import type { LessonSource, LessonStatement } from "./write";

const MAX_RELATED = 80;

/** What to select from `knowledge_concepts` for `toStatements`. */
export const STATEMENT_COLUMNS =
  "id, name, facts:document_facts(id, kind, statement, quote), statements:knowledge_statements(origin, kind, text, facts:document_facts(id, quote))";

/** Everything that the documents say about one concept, without what the AI added to it. */
export function toStatements(row: {
  facts: { id: string; statement: string; quote: string }[];
  statements: { origin: string; text: string; facts: { id: string; quote: string }[] }[];
}): LessonStatement[] {
  const merged = row.statements.filter((statement) => statement.origin === "source");
  const known = new Set(merged.flatMap((item) => item.facts.map((fact) => fact.id)));
  return [
    ...merged.map((statement) => ({
      text: statement.text,
      quotes: statement.facts.map((fact) => fact.quote),
      factIds: statement.facts.map((fact) => fact.id),
    })),
    // Facts that are still waiting to be merged are used in their own words.
    ...row.facts
      .filter((fact) => !known.has(fact.id))
      .map((fact) => ({ text: fact.statement, quotes: [fact.quote], factIds: [fact.id] })),
  ];
}

/** Whether the documents say what the concept is. Some are only a heading over a few facts. */
export const isDefined = (row: {
  facts: { kind: string }[];
  statements: { origin: string; kind: string | null }[];
}) =>
  row.facts.some((fact) => fact.kind === "definition") ||
  row.statements.some((item) => item.origin === "source" && item.kind === "definition");

/**
 * Everything the student's documents say about a lesson. `sourceKey` identifies the facts, and
 * is read first: when facts change during the reading, the lesson counts as outdated.
 * Null when the student has no material for the lesson.
 */
export async function loadLessonSource(
  db: AdminClient,
  userId: string,
  lessonId: string,
): Promise<{ source: LessonSource; sourceKey: string } | null> {
  const state = unwrap(
    await db
      .from("lesson_sources")
      .select("source_key")
      .eq("user_id", userId)
      .eq("lesson_id", lessonId)
      .maybeSingle(),
  );
  if (!state?.source_key) return null;

  const [lesson, places] = await Promise.all([
    db
      .from("lessons")
      .select("title, chapter_id, chapter:curriculum_chapters(title)")
      .eq("id", lessonId)
      .single()
      .then(unwrap),
    fetchAll((from, to) =>
      db
        .from("lesson_concepts")
        .select(
          "concept_id, lesson_id, lesson:lessons(chapter_id), concept:knowledge_concepts(name)",
        )
        .eq("user_id", userId)
        .order("position")
        .order("concept_id")
        .range(from, to),
    ),
  ]);
  const own = places.filter((place) => place.lesson_id === lessonId);
  const rows = await fetchAll((from, to) =>
    db
      .from("knowledge_concepts")
      .select(
        `${STATEMENT_COLUMNS}, conflicts:knowledge_conflicts(description, facts:document_facts(id))`,
      )
      .eq("user_id", userId)
      .in(
        "id",
        own.map((place) => place.concept_id),
      )
      .order("id")
      .order("position", { referencedTable: "knowledge_statements" })
      .range(from, to),
  );
  const byId = new Map(rows.map((row) => [row.id, row]));

  const isNear = (place: (typeof places)[number]) => place.lesson.chapter_id === lesson.chapter_id;
  const others = places.filter((place) => place.lesson_id !== lessonId);
  const related = [...others.filter(isNear), ...others.filter((place) => !isNear(place))];

  return {
    sourceKey: state.source_key,
    source: {
      title: lesson.title,
      chapterTitle: lesson.chapter.title,
      concepts: own.flatMap((place) => {
        const row = byId.get(place.concept_id);
        if (!row) return [];
        return [
          {
            name: row.name,
            statements: toStatements(row),
            conflicts: row.conflicts.map((conflict) => ({
              description: conflict.description,
              factIds: conflict.facts.map((fact) => fact.id),
            })),
            missing: row.statements
              .filter((statement) => statement.origin === "missing")
              .map((statement) => statement.text),
          },
        ];
      }),
      related: related.slice(0, MAX_RELATED).map((place) => ({
        name: place.concept.name,
        lessonId: place.lesson_id,
      })),
    },
  };
}
