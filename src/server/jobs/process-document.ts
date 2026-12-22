import "server-only";

import { createHash } from "node:crypto";

import type { AdminClient } from "@/lib/supabase/admin";
import type { Database, Json } from "@/lib/supabase/database.types";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { unwrap } from "@/lib/supabase/result";
import {
  analyzeSections,
  chunkSections,
  describeDocument,
  type ChunkAnalysis,
  type CurriculumChapter,
  type FactKind,
} from "@/server/ai/analyze";
import type { AskAi } from "@/server/ai/client";
import { batchConcepts, conceptKey, matchConcepts, mergeConcepts } from "@/server/ai/merge";
import { pagesToSample, readPages, type PageReading } from "@/server/ai/read-page";
import { extractPages, openPageImages, type PageImages } from "@/server/ingestion/extract";
import { detectFileKind } from "@/server/ingestion/file-kind";
import { detectLanguage } from "@/server/ingestion/language";
import { splitIntoSections } from "@/server/ingestion/sections";
import { countLetters } from "@/server/ingestion/text";
import { IngestionError, type SourcePage, type SourceSection } from "@/server/ingestion/types";

import { placeNewConcepts } from "./place-concepts";
import { runPool } from "./pool";

type Tables = Database["public"]["Tables"];
export type Job = Tables["document_processing_jobs"]["Row"];
type PageRow = Tables["document_pages"]["Row"];

export type JobStep = "extract" | "read" | "analyze" | "describe" | "merge" | "plan";

export const DOCUMENTS_BUCKET = "study-materials";

/** The share of the progress bar that is behind us when a step starts. */
const STEP_START: Record<JobStep, number> = {
  extract: 0,
  read: 5,
  analyze: 40,
  describe: 78,
  merge: 82,
  plan: 96,
};

export interface JobContext {
  db: AdminClient;
  ask: AskAi;
  job: Job;
  /** False once this run should stop and let another run continue. */
  hasTime: () => boolean;
  signal: AbortSignal;
}

/**
 * Moves a document through its steps. Everything that is finished is saved right away, so a
 * run that stops, for lack of time or because of an error, continues from the same place.
 * Returns whether the document is done.
 */
export async function processDocument(context: JobContext): Promise<boolean> {
  const steps: Record<JobStep, () => Promise<JobStep | "done" | "paused">> = {
    extract: () => extractStep(context),
    read: () => readStep(context),
    analyze: () => analyzeStep(context),
    describe: () => describeStep(context),
    merge: () => mergeStep(context),
    plan: () => planStep(context),
  };
  let step = context.job.step as JobStep;
  for (;;) {
    context.signal.throwIfAborted();
    if (!context.hasTime()) return false;
    const next = await steps[step]();
    if (next === "paused") return false;
    if (next === "done") return true;
    step = next;
    await updateJob(context, { step, progress: STEP_START[step] });
  }
}

async function updateJob(
  { db, job }: JobContext,
  values: Tables["document_processing_jobs"]["Update"],
) {
  unwrap(
    await db
      .from("document_processing_jobs")
      .update(values)
      .eq("id", job.id)
      .eq("lease_id", job.lease_id!)
      .select("id"),
  );
}

/** Reports progress inside a step, given how much of the step is done. */
function progressReporter(context: JobContext, step: JobStep, next: JobStep) {
  const from = STEP_START[step];
  const to = STEP_START[next];
  return (done: number, total: number) =>
    updateJob(context, { progress: Math.floor(from + ((to - from) * done) / Math.max(1, total)) });
}

async function getDocument({ db, job }: JobContext) {
  return unwrap(await db.from("uploaded_documents").select("*").eq("id", job.document_id).single());
}

async function openFile(context: JobContext) {
  const document = await getDocument(context);
  const { data, error } = await context.db.storage
    .from(DOCUMENTS_BUCKET)
    .download(document.storage_path);
  if (error) {
    throw new IngestionError("לא הצלחנו לפתוח את הקובץ מהאחסון.", "auto", { cause: error });
  }
  const bytes = new Uint8Array(await data.arrayBuffer());
  return { data: bytes, kind: await detectFileKind(bytes, document.file_name) };
}

const getPages = ({ db, job }: JobContext) =>
  fetchAll<PageRow>((from, to) =>
    db
      .from("document_pages")
      .select("*")
      .eq("document_id", job.document_id)
      .order("number")
      .range(from, to),
  );

const getSections = ({ db, job }: JobContext) =>
  fetchAll((from, to) =>
    db
      .from("document_sections")
      .select("*")
      .eq("document_id", job.document_id)
      .order("position")
      .range(from, to),
  );

const toSourcePage = (row: PageRow) =>
  ({
    number: row.number,
    label: row.label,
    text: row.text,
    method: row.method,
    vision: row.vision,
  }) as SourcePage;

type SectionRow = Awaited<ReturnType<typeof getSections>>[number];

const toSourceSection = (row: SectionRow): SourceSection => ({
  position: row.position,
  title: row.title,
  text: row.text,
  pageStart: row.page_start,
  pageEnd: row.page_end,
});

/* ---------- 1. Text that the file itself holds ---------- */

async function extractStep(context: JobContext): Promise<JobStep> {
  const { db, job } = context;
  const { data, kind } = await openFile(context);
  const hash = createHash("sha256").update(data).digest("hex");
  const twins = unwrap(
    await db
      .from("uploaded_documents")
      .select("file_name")
      .eq("user_id", job.user_id)
      .eq("content_hash", hash)
      .neq("id", job.document_id)
      .limit(1),
  );
  if (twins.length > 0) {
    throw new IngestionError(`הקובץ הזה כבר נמצא אצלך, בשם ${twins[0].file_name}.`, "never");
  }

  const pages = await extractPages(kind, data);
  if (pages.length === 0) throw new IngestionError("לא נמצא תוכן בקובץ.", "never");

  unwrap(await db.from("document_pages").delete().eq("document_id", job.document_id));
  unwrap(
    await db.from("document_pages").insert(
      pages.map((page) => ({
        ...page,
        document_id: job.document_id,
        user_id: job.user_id,
        vision_done: page.vision === "none",
      })),
    ),
  );
  unwrap(
    await db
      .from("uploaded_documents")
      .update({
        content_hash: hash,
        page_count: pages.length,
        language: detectLanguage(pages.map((page) => page.text).join("\n")),
      })
      .eq("id", job.document_id),
  );
  return "read";
}

/* ---------- 2. Scans, pictures, and pages whose digits need checking ---------- */

async function readStep(context: JobContext): Promise<JobStep | "paused"> {
  const { db, job } = context;
  const rows = await getPages(context);
  const waiting = () => rows.filter((row) => !row.vision_done);

  if (waiting().length > 0) {
    const { data, kind } = await openFile(context);
    const images = await openPageImages(kind, data);
    const report = progressReporter(context, "read", "analyze");
    const readRows = (targets: PageRow[]) =>
      runPool(inGroups(targets, PAGES_PER_REQUEST), 2, context.hasTime, async (group) => {
        await readGroup(context, images, group);
        await report(rows.length - waiting().length, rows.length);
      });
    try {
      const checks = rows.filter((row) => row.vision === "check");
      const sample = new Set(pagesToSample(checks.map((row) => row.number)));
      const first = waiting().filter((row) => row.vision === "ocr" || sample.has(row.number));
      if (!(await readRows(first))) return "paused";

      const digitsAreWrong = checks.some((row) => row.method === "repaired" || row.issue);
      if (digitsAreWrong) {
        if (!(await readRows(waiting()))) return "paused";
      } else if (waiting().length > 0) {
        // The sampled pages all show the digits that the file stores.
        unwrap(
          await db
            .from("document_pages")
            .update({ vision_done: true })
            .eq("document_id", job.document_id),
        );
      }
    } finally {
      await images.close();
    }
  }

  const pages = rows.map(toSourcePage);
  const text = pages.map((page) => page.text).join("\n");
  if (countLetters(text) < 20) {
    throw new IngestionError(
      "לא נמצא בקובץ טקסט שאפשר לקרוא. אם זה צילום, כדאי לצלם שוב באור טוב ומקרוב.",
      "never",
    );
  }
  unwrap(await db.from("document_sections").delete().eq("document_id", job.document_id));
  unwrap(
    await db.from("document_sections").insert(
      splitIntoSections(pages).map((section) => ({
        document_id: job.document_id,
        user_id: job.user_id,
        position: section.position,
        title: section.title,
        text: section.text,
        page_start: section.pageStart,
        page_end: section.pageEnd,
      })),
    ),
  );
  unwrap(
    await db
      .from("uploaded_documents")
      .update({ language: detectLanguage(text) })
      .eq("id", job.document_id),
  );
  return "analyze";
}

const PAGES_PER_REQUEST = 4;

function inGroups<T>(items: T[], size: number) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

const wasBlocked = (error: unknown) =>
  error instanceof IngestionError && error.reason === "blocked";

async function readGroup(context: JobContext, images: PageImages, rows: PageRow[]) {
  const { db, ask, signal } = context;
  const inputs = await Promise.all(
    rows.map(async (row) => ({
      page: toSourcePage(row),
      images: (await images.get(row.number)).map(
        (picture) => `data:image/jpeg;base64,${picture.toString("base64")}`,
      ),
    })),
  );
  let readings: PageReading[];
  try {
    readings = await readPages(inputs, ask, signal);
  } catch (error) {
    if (!wasBlocked(error)) throw error;
    // Finds the page that was refused, so that one page does not stop the document.
    if (rows.length > 1) {
      for (const row of rows) await readGroup(context, images, [row]);
      return;
    }
    readings = [{ page: inputs[0].page, issue: "שירות ה־AI סירב לקרוא את התמונה של העמוד הזה." }];
  }
  for (const [index, row] of rows.entries()) {
    const { page, issue } = readings[index];
    unwrap(
      await db
        .from("document_pages")
        .update({ text: page.text, method: page.method, issue, vision_done: true })
        .eq("document_id", row.document_id)
        .eq("number", row.number),
    );
    Object.assign(row, { text: page.text, method: page.method, issue, vision_done: true });
  }
}

/* ---------- 3. Facts, each tied to its source ---------- */

async function analyzeStep(context: JobContext): Promise<JobStep | "paused"> {
  const { db, ask, signal } = context;
  const [rows, pages, chapters] = await Promise.all([
    getSections(context),
    getPages(context),
    getCurriculum(db),
  ]);
  const idOf = new Map(rows.map((row) => [row.position, row.id]));
  const sourcePages = pages.map(toSourcePage);
  const open = rows.filter((row) => !row.analyzed_at);
  const report = progressReporter(context, "analyze", "describe");
  let done = rows.length - open.length;

  /** A section that the AI service refuses is reported to the student, and the rest goes on. */
  const analyzeOrSkip = async (sections: SourceSection[]): Promise<ChunkAnalysis> => {
    try {
      return await analyzeSections(sections, sourcePages, chapters, ask, signal);
    } catch (error) {
      if (!wasBlocked(error)) throw error;
      if (sections.length === 1) {
        const [{ position, pageStart }] = sections;
        const note = "שירות ה־AI סירב לנתח את הקטע הזה. הטקסט שלו נשמר.";
        return { facts: [], unclear: [{ sectionPosition: position, page: pageStart, note }] };
      }
      const parts: ChunkAnalysis[] = [];
      for (const section of sections) parts.push(await analyzeOrSkip([section]));
      return {
        facts: parts.flatMap((part) => part.facts),
        unclear: parts.flatMap((part) => part.unclear),
      };
    }
  };

  const finished = await runPool(
    chunkSections(open.map(toSourceSection)),
    2,
    context.hasTime,
    async (sections) => {
      const { facts, unclear } = await analyzeOrSkip(sections);
      const { error } = await db.rpc("save_section_analysis", {
        p_sections: sections.map((section) => ({
          id: idOf.get(section.position)!,
          unclear: unclear
            .filter((item) => item.sectionPosition === section.position)
            .map(({ page, note }) => ({ page, note })),
        })),
        p_facts: facts.map((fact) => ({
          section_id: idOf.get(fact.sectionPosition)!,
          page: fact.page,
          kind: fact.kind,
          concept_name: fact.concept,
          chapter_id: fact.chapterId,
          statement: fact.statement,
          quote: fact.quote,
          important: fact.important,
          verified: fact.verified,
        })),
      });
      if (error) throw new Error(error.message);
      done += sections.length;
      await report(done, rows.length);
    },
  );
  return finished ? "describe" : "paused";
}

async function getCurriculum(db: AdminClient): Promise<CurriculumChapter[]> {
  return unwrap(
    await db
      .from("curriculum_chapters")
      .select("id, title, description")
      .is("owner_id", null)
      .order("position"),
  );
}

/* ---------- 4. Title, summary and chapters ---------- */

async function describeStep(context: JobContext): Promise<JobStep> {
  const { db, ask, job, signal } = context;
  const [document, rows, facts] = await Promise.all([
    getDocument(context),
    getSections(context),
    fetchAll((from, to) =>
      db
        .from("document_facts")
        .select("section_id, statement, important, verified")
        .eq("document_id", job.document_id)
        .order("id")
        .range(from, to),
    ),
  ]);
  const positionOf = new Map(rows.map((row) => [row.id, row.position]));
  const overview = await describeDocument(
    document.file_name,
    rows.map(toSourceSection),
    facts.map((fact) => ({ ...fact, sectionPosition: positionOf.get(fact.section_id)! })),
    ask,
    signal,
  );
  unwrap(
    await db
      .from("uploaded_documents")
      .update({
        title: overview.title,
        summary: overview.summary,
        outline: overview.chapters as unknown as NonNullable<Json>,
      })
      .eq("id", job.document_id),
  );
  return "merge";
}

/* ---------- 5. One knowledge base from all documents ---------- */

async function mergeStep(context: JobContext): Promise<JobStep | "paused"> {
  const { db, ask, job, signal } = context;
  const open = await fetchAll((from, to) =>
    db
      .from("document_facts")
      .select("concept_name")
      .eq("document_id", job.document_id)
      .eq("verified", true)
      .is("concept_id", null)
      .order("id")
      .range(from, to),
  );
  if (open.length > 0) {
    const known = await fetchAll((from, to) =>
      db
        .from("knowledge_concepts")
        .select("id, name")
        .eq("user_id", job.user_id)
        .order("id")
        .range(from, to),
    );
    const names = [...new Set(open.map((fact) => fact.concept_name))];
    const matches = await matchConcepts(names, known, ask, signal);
    const { error } = await db.rpc("assign_document_concepts", {
      p_document_id: job.document_id,
      p_matches: names.map((from) => {
        const name = matches.get(from)!;
        return { from, name, key: conceptKey(name) };
      }),
    });
    if (error) throw new Error(error.message);
  }

  const report = progressReporter(context, "merge", "plan");
  const finished = await mergeWaitingConcepts({
    db,
    ask,
    userId: job.user_id,
    signal,
    hasTime: context.hasTime,
    onProgress: report,
  });
  return finished ? "plan" : "paused";
}

/* ---------- 6. A place in the course for every new concept ---------- */

async function planStep({ db, ask, job, signal }: JobContext): Promise<"done"> {
  await placeNewConcepts({ db, ask, userId: job.user_id, signal });
  // Flashcards follow the definitions in the documents.
  unwrap(await db.rpc("refresh_practice_material", { p_user_id: job.user_id }));
  return "done";
}

/** Rebuilds the concepts whose facts changed. Also used after a document is deleted. */
export async function mergeWaitingConcepts({
  db,
  ask,
  userId,
  signal,
  hasTime,
  onProgress,
}: Pick<JobContext, "db" | "ask" | "signal" | "hasTime"> & {
  userId: string;
  onProgress?: (done: number, total: number) => Promise<void>;
}): Promise<boolean> {
  const concepts = await fetchAll((from, to) =>
    db
      .from("knowledge_concepts")
      .select("id, name, facts:document_facts(id, document_id, kind, statement, quote)")
      .eq("user_id", userId)
      .eq("needs_merge", true)
      .order("id")
      .range(from, to),
  );
  const inputs = concepts
    .filter((concept) => concept.facts.length > 0)
    .map((concept) => ({
      conceptId: concept.id,
      name: concept.name,
      facts: concept.facts.map((fact) => ({
        id: fact.id,
        documentId: fact.document_id,
        kind: fact.kind as FactKind,
        statement: fact.statement,
        quote: fact.quote,
      })),
    }));

  let done = 0;
  return runPool(batchConcepts(inputs), 2, hasTime, async (batch) => {
    for (const merged of await mergeConcepts(batch, ask, signal)) {
      const input = batch.find((item) => item.conceptId === merged.conceptId)!;
      const { error } = await db.rpc("save_concept_merge", {
        p_concept_id: merged.conceptId,
        p_fact_ids: input.facts.map((fact) => fact.id),
        p_statements: [
          ...merged.statements.map(({ kind, text, factIds }) => ({
            origin: "source",
            kind,
            text,
            facts: factIds,
          })),
          ...merged.additions.map((text) => ({ origin: "ai", kind: null, text, facts: [] })),
          ...merged.missing.map((text) => ({ origin: "missing", kind: null, text, facts: [] })),
        ],
        p_conflicts: merged.conflicts.map(({ description, factIds }) => ({
          description,
          facts: factIds,
        })),
      });
      if (error) throw new Error(error.message);
    }
    done += batch.length;
    await onProgress?.(done, inputs.length);
  });
}
