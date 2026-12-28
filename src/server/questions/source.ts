import "server-only";

import type { AdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { isDefined, STATEMENT_COLUMNS, toStatements } from "@/server/lessons/source";

import { shuffle } from "./generate";
import type { QuestionConcept, QuestionSource } from "./types";

/** Ids travel in the address of the query, so they are sent in groups. */
const IDS_PER_QUERY = 100;
const MAX_CONCEPTS = 30;

export interface SourceFilter {
  chapterIds?: string[];
  lessonIds?: string[];
  conceptIds?: string[];
}

export type ConceptPlace = Omit<QuestionConcept, "statements" | "isDefined">;

/** Every concept of the student's documents that fits the filter, and where it is taught. */
export async function listConcepts(
  db: AdminClient,
  userId: string,
  { chapterIds, lessonIds, conceptIds }: SourceFilter,
): Promise<ConceptPlace[]> {
  const rows = await fetchAll((from, to) =>
    db
      .from("lesson_concepts")
      .select(
        "concept_id, lesson_id, lesson:lessons(title, chapter_id), concept:knowledge_concepts(name)",
      )
      .eq("user_id", userId)
      .order("position")
      .order("concept_id")
      .range(from, to),
  );
  return rows
    .map((row) => ({
      id: row.concept_id,
      name: row.concept.name,
      lessonId: row.lesson_id,
      lessonTitle: row.lesson.title,
      chapterId: row.lesson.chapter_id,
    }))
    .filter(
      (place) =>
        (!chapterIds || chapterIds.includes(place.chapterId)) &&
        (!lessonIds || lessonIds.includes(place.lessonId)) &&
        (!conceptIds || conceptIds.includes(place.id)),
    );
}

/**
 * What the student's documents say, for writing questions. When more concepts fit than one
 * request can hold, a random choice is taken, spread evenly over the chapters.
 */
export async function loadQuestionSource(
  db: AdminClient,
  userId: string,
  filter: SourceFilter,
  maxConcepts = MAX_CONCEPTS,
): Promise<QuestionSource> {
  const places = spread(await listConcepts(db, userId, filter)).slice(0, maxConcepts);
  const groups = Array.from({ length: Math.ceil(places.length / IDS_PER_QUERY) }, (_, index) =>
    places.slice(index * IDS_PER_QUERY, (index + 1) * IDS_PER_QUERY).map((place) => place.id),
  );
  const rows = await Promise.all(
    groups.map((ids) =>
      fetchAll((from, to) =>
        db
          .from("knowledge_concepts")
          .select(STATEMENT_COLUMNS)
          .eq("user_id", userId)
          .in("id", ids)
          .order("id")
          .order("position", { referencedTable: "knowledge_statements" })
          .range(from, to),
      ),
    ),
  );
  const known = new Map(
    rows
      .flat()
      .map((row) => [row.id, { statements: toStatements(row), isDefined: isDefined(row) }]),
  );
  return {
    concepts: places
      .map((place) => ({
        ...place,
        ...(known.get(place.id) ?? { statements: [], isDefined: false }),
      }))
      .filter((concept) => concept.statements.length > 0),
  };
}

/** Random order that takes one concept of every chapter in turn. */
function spread(places: ConceptPlace[]) {
  const chapters = Map.groupBy(shuffle(places), (place) => place.chapterId);
  const lists = [...chapters.values()];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, index) =>
    lists.flatMap((list) => list[index] ?? []),
  ).flat();
}
