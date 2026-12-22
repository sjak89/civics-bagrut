import "server-only";

import { cache } from "react";

import { requireSession } from "@/lib/auth/session";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unwrap } from "@/lib/supabase/result";
import type {
  DocumentFact,
  DocumentPage,
  DocumentStatus,
  FactKind,
  KnowledgeChapter,
  KnowledgeSource,
  PageLabel,
  ProcessingStep,
  StudyDocument,
} from "@/types/domain";

import type { MaterialsService } from "../contracts";

const DOCUMENT_COLUMNS =
  "id, file_name, title, size_bytes, uploaded_at, status, jobs:document_processing_jobs(step, progress, last_error, can_retry, created_at)";

interface DocumentRow {
  id: string;
  file_name: string;
  title: string | null;
  size_bytes: number;
  uploaded_at: string | null;
  status: string;
  jobs: { step: string; progress: number; last_error: string | null; can_retry: boolean }[];
}

/** Rows come with only their newest job. */
function toDocument(row: DocumentRow): StudyDocument {
  const job = row.jobs[0];
  return {
    id: row.id,
    fileName: row.file_name,
    title: row.title,
    sizeBytes: row.size_bytes,
    uploadedAt: row.uploaded_at!,
    status: row.status as DocumentStatus,
    step: (job?.step ?? "extract") as ProcessingStep,
    progress: job?.progress ?? 0,
    error: job?.last_error ?? null,
    canRetry: row.status === "failed" && (job?.can_retry ?? true),
  };
}

const isUuid = (value: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);

const getDocument = cache<MaterialsService["getDocument"]>(async (id) => {
  if (!isUuid(id)) return null;
  const { supabase } = await requireSession();
  const row = await supabase
    .from("uploaded_documents")
    .select(`${DOCUMENT_COLUMNS}, summary, language, page_count, outline`)
    .eq("id", id)
    .not("uploaded_at", "is", null)
    .order("created_at", { referencedTable: "document_processing_jobs", ascending: false })
    .limit(1, { referencedTable: "document_processing_jobs" })
    .maybeSingle()
    .then(unwrap);
  if (!row) return null;

  const [facts, issues, sections, firstPage, chapters] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("document_facts")
        .select("id, kind, concept_name, chapter_id, statement, quote, page, important, verified")
        .eq("document_id", id)
        .order("page")
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("document_pages")
      .select("number, issue")
      .eq("document_id", id)
      .not("issue", "is", null)
      .order("number")
      .then(unwrap),
    supabase
      .from("document_sections")
      .select("unclear")
      .eq("document_id", id)
      .neq("unclear", "[]")
      .order("position")
      .then(unwrap),
    supabase.from("document_pages").select("label").eq("document_id", id).limit(1).then(unwrap),
    supabase
      .from("curriculum_chapters")
      .select("id, title")
      .is("owner_id", null)
      .order("position")
      .then(unwrap),
  ]);

  const toFact = (fact: (typeof facts)[number]): DocumentFact => ({
    id: fact.id,
    kind: fact.kind as FactKind,
    concept: fact.concept_name,
    chapterId: fact.chapter_id,
    statement: fact.statement,
    quote: fact.quote,
    page: fact.page,
    important: fact.important,
  });
  const confirmed = facts.filter((fact) => fact.verified).map(toFact);

  return {
    ...toDocument(row),
    summary: row.summary,
    language: row.language,
    pageCount: row.page_count,
    pageLabel: (firstPage[0]?.label ?? "page") as PageLabel,
    outline: row.outline as { title: string; pageStart: number; pageEnd: number }[],
    chapters: chapters
      .map((chapter) => ({
        ...chapter,
        factCount: confirmed.filter((fact) => fact.chapterId === chapter.id).length,
      }))
      .filter((chapter) => chapter.factCount > 0),
    facts: confirmed,
    review: {
      unconfirmed: facts.filter((fact) => !fact.verified).map(toFact),
      pages: [
        ...issues.map(({ number, issue }) => ({ number, note: issue! })),
        ...sections.flatMap(({ unclear }) =>
          (unclear as { page: number; note: string }[]).map(({ page, note }) => ({
            number: page,
            note,
          })),
        ),
      ].sort((a, b) => a.number - b.number),
    },
  };
});

const OTHER_CHAPTER = "מושגים נוספים";

export const materialsService: MaterialsService = {
  async getDocuments() {
    const { supabase } = await requireSession();
    const rows = await supabase
      .from("uploaded_documents")
      .select(DOCUMENT_COLUMNS)
      .not("uploaded_at", "is", null)
      .order("created_at", { ascending: false })
      .order("created_at", { referencedTable: "document_processing_jobs", ascending: false })
      .limit(1, { referencedTable: "document_processing_jobs" })
      .then(unwrap);
    return rows.map(toDocument);
  },

  getDocument,

  async getPages(documentId) {
    if (!isUuid(documentId)) return [];
    const { supabase } = await requireSession();
    const rows = await supabase
      .from("document_pages")
      .select("number, label, text, method, issue")
      .eq("document_id", documentId)
      .order("number")
      .then(unwrap);
    return rows as DocumentPage[];
  },

  async getKnowledgeChapters() {
    const { supabase } = await requireSession();
    const [chapters, concepts] = await Promise.all([
      supabase
        .from("curriculum_chapters")
        .select("id, title")
        .is("owner_id", null)
        .order("position")
        .then(unwrap),
      fetchAll((from, to) =>
        supabase
          .from("knowledge_concepts")
          .select("id, chapter_id, knowledge_statements!inner(id), knowledge_conflicts(id)")
          .limit(1, { referencedTable: "knowledge_statements" })
          .order("id")
          .range(from, to),
      ),
    ]);
    const all: { id: string | null; title: string }[] = [
      ...chapters,
      { id: null, title: OTHER_CHAPTER },
    ];
    return all
      .map((chapter): KnowledgeChapter => {
        const own = concepts.filter((concept) => concept.chapter_id === chapter.id);
        return {
          ...chapter,
          conceptCount: own.length,
          conflictCount: own.reduce((sum, concept) => sum + concept.knowledge_conflicts.length, 0),
        };
      })
      .filter((chapter) => chapter.conceptCount > 0);
  },

  async getKnowledge(chapterId) {
    const { supabase } = await requireSession();
    const source =
      "facts:document_facts(id, page, statement, quote, document:uploaded_documents(id, file_name, title, mime_type))" as const;
    const [rows, labels] = await Promise.all([
      fetchAll((from, to) => {
        const query = supabase.from("knowledge_concepts").select(
          `id, name,
             statements:knowledge_statements!inner(id, origin, kind, text, ${source}),
             conflicts:knowledge_conflicts(id, description, ${source})`,
        );
        return (
          chapterId === null ? query.is("chapter_id", null) : query.eq("chapter_id", chapterId)
        )
          .order("name")
          .order("id")
          .order("position", { referencedTable: "knowledge_statements" })
          .range(from, to);
      }),
      supabase.from("document_pages").select("document_id, label").eq("number", 1).then(unwrap),
    ]);
    const labelOf = new Map(labels.map((page) => [page.document_id, page.label as PageLabel]));

    type Fact = (typeof rows)[number]["conflicts"][number]["facts"][number];
    const toSource = (fact: Fact): KnowledgeSource => ({
      factId: fact.id,
      documentId: fact.document.id,
      documentName: fact.document.title ?? fact.document.file_name,
      isPdf: fact.document.mime_type === "application/pdf",
      page: fact.page,
      pageLabel: labelOf.get(fact.document.id) ?? "page",
      statement: fact.statement,
      quote: fact.quote,
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      statements: row.statements
        .filter((statement) => statement.origin === "source")
        .map((statement) => ({
          id: statement.id,
          kind: (statement.kind ?? "fact") as FactKind,
          text: statement.text,
          sources: statement.facts.map(toSource),
        })),
      conflicts: row.conflicts.map((conflict) => ({
        id: conflict.id,
        description: conflict.description,
        sources: conflict.facts.map(toSource),
      })),
      additions: row.statements.filter((s) => s.origin === "ai").map((s) => s.text),
      missing: row.statements.filter((s) => s.origin === "missing").map((s) => s.text),
    }));
  },
};
