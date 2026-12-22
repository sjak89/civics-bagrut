import "server-only";

import { z } from "zod";

import type { getSession } from "@/lib/auth/session";
import { unwrap } from "@/lib/supabase/result";
import { toWords } from "@/server/ingestion/text";
import { pageLabels, SOURCE_COLUMNS, toSource } from "@/services/supabase/sources";
import type { KnowledgeSource, PageLabel, TutorSource } from "@/types/domain";

import type { MaterialItem } from "./search";

type StudentClient = NonNullable<Awaited<ReturnType<typeof getSession>>>["supabase"];

/** A source of an answer, as it is stored in `tutor_messages.sources`. */
export const storedSourcesSchema = z.array(
  z.union([
    z.object({ number: z.number(), factIds: z.array(z.string()) }),
    z.object({
      number: z.number(),
      documentId: z.string(),
      page: z.number(),
      /** The document's own words, copied from the passage by code and never by the model. */
      quote: z.string(),
    }),
  ]),
);
export type StoredSource = z.infer<typeof storedSourcesSchema>[number];

export function toStoredSource(number: number, item: MaterialItem, answer: string): StoredSource {
  return "factIds" in item
    ? { number, factIds: item.factIds }
    : {
        number,
        documentId: item.documentId,
        page: item.page,
        quote: closestLines(item.text, answer),
      };
}

const QUOTE_LENGTH = 320;

/** The part of a passage that has the most words in common with the answer. */
export function closestLines(passage: string, answer: string) {
  const known = new Set(toWords(answer).filter((word) => word.length >= 3));
  const pieces = passage
    .split(/\n|(?<=[.!?])\s+/)
    .map((piece) => piece.replace(/^#+\s*/, "").trim())
    .filter((piece) => piece.length >= 15);
  let best = { score: -1, start: 0 };
  pieces.forEach((piece, start) => {
    const words = new Set(toWords(piece));
    const score = [...words].filter((word) => known.has(word)).length;
    if (score > best.score) best = { score, start };
  });
  const quote = pieces[best.start] ?? passage.trim();
  if (quote.length <= QUOTE_LENGTH) return quote;
  return `${quote.slice(0, QUOTE_LENGTH).replace(/\s+\S*$/, "")}...`;
}

/** Ids travel in the address of the query, so they are sent in groups. */
const IDS_PER_QUERY = 100;

/**
 * The places in the documents behind stored sources. Deleted facts and files are left out,
 * so a source without places means that its file is gone.
 */
export async function loadPlaces(supabase: StudentClient, sources: StoredSource[]) {
  const factIds = [...new Set(sources.flatMap((s) => ("factIds" in s ? s.factIds : [])))];
  const documentIds = [...new Set(sources.flatMap((s) => ("factIds" in s ? [] : s.documentId)))];
  const groups = Array.from({ length: Math.ceil(factIds.length / IDS_PER_QUERY) }, (_, index) =>
    factIds.slice(index * IDS_PER_QUERY, (index + 1) * IDS_PER_QUERY),
  );
  const [labelRows, documents, ...factRows] = await Promise.all([
    supabase.from("document_pages").select("document_id, label").eq("number", 1).then(unwrap),
    documentIds.length > 0
      ? supabase
          .from("uploaded_documents")
          .select("id, file_name, title, mime_type")
          .in("id", documentIds)
          .then(unwrap)
      : [],
    ...groups.map((ids) =>
      supabase.from("document_facts").select(SOURCE_COLUMNS).in("id", ids).then(unwrap),
    ),
  ]);
  const labels: Map<string, PageLabel> = pageLabels(labelRows);
  const facts = new Map(factRows.flat().map((fact) => [fact.id, toSource(fact, labels)]));
  const files = new Map(documents.map((document) => [document.id, document]));

  return (source: StoredSource): TutorSource => {
    if ("factIds" in source) {
      return { number: source.number, places: source.factIds.flatMap((id) => facts.get(id) ?? []) };
    }
    const file = files.get(source.documentId);
    const place: KnowledgeSource | undefined = file && {
      factId: `${source.documentId}-${source.page}-${source.number}`,
      documentId: source.documentId,
      documentName: file.title ?? file.file_name,
      isPdf: file.mime_type === "application/pdf",
      page: source.page,
      pageLabel: labels.get(source.documentId) ?? "page",
      statement: "",
      quote: source.quote,
    };
    return { number: source.number, places: place ? [place] : [] };
  };
}
