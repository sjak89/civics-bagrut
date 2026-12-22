import "server-only";

import type { KnowledgeSource, PageLabel } from "@/types/domain";

/** What to select from `document_facts` in order to show where a piece of text comes from. */
export const SOURCE_COLUMNS =
  "id, page, statement, quote, document:uploaded_documents(id, file_name, title, mime_type)";

interface SourceRow {
  id: string;
  page: number;
  statement: string;
  quote: string;
  document: { id: string; file_name: string; title: string | null; mime_type: string };
}

export function toSource(fact: SourceRow, labels: Map<string, PageLabel>): KnowledgeSource {
  return {
    factId: fact.id,
    documentId: fact.document.id,
    documentName: fact.document.title ?? fact.document.file_name,
    isPdf: fact.document.mime_type === "application/pdf",
    page: fact.page,
    pageLabel: labels.get(fact.document.id) ?? "page",
    statement: fact.statement,
    quote: fact.quote,
  };
}

/** What the page numbers of each document count, from its first page. */
export function pageLabels(rows: { document_id: string; label: string }[]) {
  return new Map(rows.map((page) => [page.document_id, page.label as PageLabel]));
}
