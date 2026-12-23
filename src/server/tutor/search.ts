import "server-only";

import type { getSession } from "@/lib/auth/session";
import { unwrap } from "@/lib/supabase/result";
import { asQuestion, embedTexts } from "@/server/ai/client";
import { toWords } from "@/server/ingestion/text";

type StudentClient = NonNullable<Awaited<ReturnType<typeof getSession>>>["supabase"];

/** One numbered piece of the student's material, as the model sees it. */
export type MaterialItem = {
  text: string;
  /** The wording in the documents, for checking quotations and numbers. */
  quotes: string[];
} & ({ factIds: string[] } | { documentId: string; page: number });

export interface TutorMaterial {
  concepts: {
    id: string;
    name: string;
    /** Where the concept is taught, for connections between chapters. */
    place: string | null;
    items: MaterialItem[];
    conflicts: string[];
    missing: string[];
  }[];
  passages: { title: string; item: MaterialItem }[];
}

/** What the previous answer rested on. Follow-up questions keep it at hand. */
export interface Carried {
  factIds: string[];
  pages: { documentId: string; page: number }[];
}

const CONCEPTS = 8;
const PASSAGES = 4;
/** What a quiz without a topic is about. */
const SURPRISE_CONCEPTS = 2;

/**
 * Below this, a chunk is only the best of a bad lot, and would mislead the model. Measured on a
 * civics booklet: questions about pizza or physics reach 0.60, and real matches start at 0.63.
 */
const MIN_SIMILARITY = 0.62;
/** The same for a chunk or a question without an embedding. */
const MIN_WORD_SCORE = 0.6;

const PREFIXES = /^(?:[ושהבלכמ]{1,2})(?=\p{L}{3})/u;
const COMMON_WORDS = new Set(
  `מה מהי מהו מהם מי למה מדוע איך כיצד איפה מתי האם כמה איזה איזו של את על עם בין לבין גם או אם כי זה זאת זו
  הוא היא הם הן יש אין לי לך אני אתה לא כן רק עוד יותר כמו אבל הבדל ההבדל הסבר תסביר תסבירי להסביר הסבירו
  תן תני דוגמה דוגמאות בבקשה רוצה צריך אפשר מושג המושג מושגים המושגים בגרות לבגרות בבגרות שאלה שאלות
  תשובה פשוט בפשטות השווה השוואה תבחן אותי חשוב חשובה לדעת יודע יודעת הבנתי מבין מבינה נכון אולי תודה עכשיו שוב אחרת
  טבלה בטבלה רשימה ברשימה בקצרה בקיצור בנקודות סכם תסכם סיכום תרחיב הרחב פרט תפרט המשך תמשיך`.split(
    /\s+/,
  ),
);

/** The words of a question that say what it is about, without Hebrew prefixes. */
export function searchWords(question: string) {
  const words = toWords(question)
    .filter((word) => word.length >= 3 && !COMMON_WORDS.has(word.replace(/^ו/, "")))
    .map((word) => (word.length >= 5 ? word.replace(PREFIXES, "") : word))
    .filter((word) => !COMMON_WORDS.has(word));
  return [...new Set(words)].slice(0, 20);
}

/**
 * Finds what the student's documents say about a question. Everything is read with the
 * student's own client, so Row Level Security keeps other students' material out.
 * `question` is null for a quiz without a topic.
 */
export async function findMaterial(
  supabase: StudentClient,
  question: string | null,
  carried: Carried,
  signal?: AbortSignal,
): Promise<TutorMaterial> {
  const found = question === null ? [] : await search(supabase, question, signal);
  const passages = found.filter((chunk) => chunk.kind === "passage");
  const conceptIds = new Set(
    found.filter((chunk) => chunk.kind === "concept").map((chunk) => chunk.concept_id),
  );
  if (question === null) {
    const all = unwrap(
      await supabase.from("search_chunks").select("concept_id").eq("kind", "concept"),
    );
    for (let i = 0; i < SURPRISE_CONCEPTS && all.length > 0; i++) {
      conceptIds.add(all.splice(Math.floor(Math.random() * all.length), 1)[0].concept_id!);
    }
  }

  const [before, pages] = await Promise.all([
    carried.factIds.length > 0
      ? supabase
          .from("document_facts")
          .select("concept_id")
          .in("id", carried.factIds.slice(0, 60))
          .not("concept_id", "is", null)
          .then(unwrap)
      : [],
    carried.pages.length > 0
      ? supabase
          .from("search_chunks")
          .select("id, document_id, page, title, content")
          .eq("kind", "passage")
          .in("document_id", [...new Set(carried.pages.map((place) => place.documentId))])
          .in("page", [...new Set(carried.pages.map((place) => place.page))])
          .limit(PASSAGES)
          .then(unwrap)
      : [],
  ]);
  // What the talk is already about comes first.
  const ordered = [...new Set([...before.map((fact) => fact.concept_id!), ...conceptIds])];
  const concepts = await loadConcepts(supabase, ordered.slice(0, CONCEPTS + 4));

  const texts = [...pages, ...passages].filter(
    (chunk, index, all) => all.findIndex((other) => other.id === chunk.id) === index,
  );
  return {
    concepts,
    passages: texts.slice(0, PASSAGES + 1).map((chunk) => ({
      title: chunk.title,
      item: {
        text: chunk.content,
        quotes: [],
        documentId: chunk.document_id!,
        page: chunk.page!,
      },
    })),
  };
}

export async function search(supabase: StudentClient, question: string, signal?: AbortSignal) {
  const embedding = await embedTexts([asQuestion(question)], signal).catch((error) => {
    signal?.throwIfAborted();
    // The search by words still works.
    console.error("The question got no embedding:", error);
    return null;
  });
  const rows = unwrap(
    await supabase.rpc("search_study_material", {
      p_question: question,
      p_words: searchWords(question),
      ...(embedding && { p_embedding: JSON.stringify(embedding[0]) }),
      p_concepts: CONCEPTS,
      p_passages: PASSAGES,
    }),
  );
  return rows.filter((row) =>
    // The generated types do not know that it can be null.
    (row.similarity as number | null) === null
      ? row.word_score >= MIN_WORD_SCORE
      : row.similarity >= MIN_SIMILARITY,
  );
}

async function loadConcepts(
  supabase: StudentClient,
  ids: string[],
): Promise<TutorMaterial["concepts"]> {
  if (ids.length === 0) return [];
  const [rows, places] = await Promise.all([
    supabase
      .from("knowledge_concepts")
      .select(
        `id, name, facts:document_facts(id, statement, quote),
         statements:knowledge_statements(origin, text, facts:document_facts(id, quote)),
         conflicts:knowledge_conflicts(description)`,
      )
      .in("id", ids)
      .order("position", { referencedTable: "knowledge_statements" })
      .then(unwrap),
    supabase
      .from("lesson_concepts")
      .select("concept_id, lesson:lessons(title, chapter:curriculum_chapters(title))")
      .in("concept_id", ids)
      .then(unwrap),
  ]);
  const placeOf = new Map(
    places.map((place) => [
      place.concept_id,
      `${place.lesson.chapter.title}, ${place.lesson.title}`,
    ]),
  );
  return rows
    .map((row) => {
      const merged = row.statements.filter((statement) => statement.origin === "source");
      const known = new Set(merged.flatMap((item) => item.facts.map((fact) => fact.id)));
      return {
        id: row.id,
        name: row.name,
        place: placeOf.get(row.id) ?? null,
        items: [
          ...merged.map((statement) => ({
            text: statement.text,
            quotes: statement.facts.map((fact) => fact.quote),
            factIds: statement.facts.map((fact) => fact.id),
          })),
          // Facts that are still waiting to be merged are used in their own words.
          ...row.facts
            .filter((fact) => !known.has(fact.id))
            .map((fact) => ({ text: fact.statement, quotes: [fact.quote], factIds: [fact.id] })),
        ],
        conflicts: row.conflicts.map((conflict) => conflict.description),
        missing: row.statements
          .filter((statement) => statement.origin === "missing")
          .map((statement) => statement.text),
      };
    })
    .filter((concept) => concept.items.length > 0)
    .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

/** Everything in the order of the numbers that the model sees: item 1 is the first. */
export function numberedItems(material: TutorMaterial): MaterialItem[] {
  return [
    ...material.concepts.flatMap((concept) => concept.items),
    ...material.passages.map((passage) => passage.item),
  ];
}
