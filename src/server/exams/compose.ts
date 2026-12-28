import "server-only";

import type { AskAi } from "@/server/ai/client";
import { IngestionError } from "@/server/ingestion/types";
import { generateQuestions } from "@/server/questions/generate";
import type {
  GeneratedMultipleChoice,
  GeneratedOpen,
  QuestionConcept,
  QuestionSource,
  QuestionSpec,
} from "@/server/questions/types";
import type { WrittenExamPart } from "@/types/domain";

import type { ExamSlot, SlotKind } from "./blueprint";

/** Fills the places of an exam with questions about the student's own material. */

export type ExamItem = GeneratedMultipleChoice | GeneratedOpen;

export interface ExamDraft {
  slots: ExamSlot[];
  /** Which lessons each request is about. Chosen once, so a stopped run continues the same exam. */
  batches?: ExamBatch[];
  /** By the index of the slot. */
  questions?: Record<number, ExamItem>;
  /** How many requests were already sent for each batch. */
  rounds?: number[];
}
export interface ExamBatch {
  slots: number[];
  lessonIds: string[];
}
export interface ExamLesson {
  id: string;
  chapterId: string;
}

/** Shares of the points of a question, in percent, and the order in which students write them. */
const RUBRICS: Partial<Record<SlotKind, NonNullable<QuestionSpec["criteria"]>>> = {
  event: [
    { role: "names the right concept", points: 30, kind: "knowledge" },
    { role: "presents (defines) the concept in full", points: 30 },
    { role: "quotes the words of the passage that show it", points: 20, kind: "application" },
    {
      role: "explains how the quote shows parts of the definition",
      points: 20,
      kind: "application",
    },
  ],
  text: [
    { role: "presents (defines) the concept in full", points: 40 },
    { role: "quotes a sentence of the passage that shows it", points: 30, kind: "application" },
    {
      role: "explains how the quote shows parts of the definition",
      points: 30,
      kind: "application",
    },
  ],
  argument: [
    { role: "states a clear claim", points: 20 },
    { role: "gives a reason for it that uses a civics concept", points: 40, kind: "application" },
    {
      role: "gives a reason for the opposite position that uses a civics concept",
      points: 40,
      kind: "application",
    },
  ],
};

const BRIEFS: Record<SlotKind, string> = {
  closed:
    "One clear question with four options of similar length. When it is about a case, the case is told in the question itself.",
  event:
    "The passage is a short news item of 4 to 6 sentences about an invented event in Israel, with something an involved person said. It never names the concept, and nobody in it states its definition or a general principle: they talk about what happened to them or what they decided, so that the student has to recognise the concept from the case. The question asks to name and present the concept that it shows, to quote the words that show it, and to explain the connection.",
  concept:
    "Ask to present one concept, principle, role or its features, as the material defines it. No passage.",
  text: "The passage is one opinion article of 3 to 5 paragraphs that this group of questions shares. Each question is about a different concept, names it, and asks to present it, to quote a sentence that shows it, and to explain the connection.",
  argument:
    "Present a public dispute in one or two neutral sentences. Then ask the student to state their own position as a clear claim, to give one reason for it, and to give one reason for the opposite position, each based on civics concepts. The first criterion is a clear claim of either side, the second a reason for the side the student chose, and the third a reason for the other side. The model answer shows one possible claim and says that the opposite claim is equally acceptable. The criteria never prefer a side.",
};

const SKILLS: Record<SlotKind, QuestionSpec["skill"]> = {
  closed: "concept",
  event: "scenario",
  concept: "definition",
  text: "application",
  argument: "application",
};

/** This brings several concepts together, so the writer chooses them. */
const FREE_CHOICE: SlotKind[] = ["argument"];

const toSpec = (slot: ExamSlot, conceptId: string | undefined): QuestionSpec => ({
  conceptId,
  type: slot.kind === "closed" ? "multiple-choice" : "open",
  difficulty: slot.difficulty,
  points: 100,
  skill: SKILLS[slot.kind],
  brief: BRIEFS[slot.kind],
  // Left open for closed questions: a case that the AI puts there anyway is shown, not lost.
  ...(slot.kind !== "closed" && { withPassage: slot.kind === "event" || slot.kind === "text" }),
  ...(slot.kind === "text" && { passageKey: "text" }),
  ...(RUBRICS[slot.kind] && { criteria: RUBRICS[slot.kind] }),
});

type Random = () => number;

function shuffle<T>(items: T[], random: Random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const MAX_TEXT_LESSONS = 3;

/**
 * One request for each part of the exam. The lessons come in random order, a different chapter
 * each time, so that an exam covers as much as the material allows. The questions on the long
 * text share a passage, so they stay in one chapter.
 */
export function planBatches(
  slots: ExamSlot[],
  lessons: ExamLesson[],
  random: Random = Math.random,
): ExamBatch[] {
  if (lessons.length === 0) return [];
  const byChapter = new Map<string, ExamLesson[]>();
  for (const lesson of shuffle(lessons, random)) {
    byChapter.set(lesson.chapterId, [...(byChapter.get(lesson.chapterId) ?? []), lesson]);
  }
  const chapters = shuffle([...byChapter.values()], random);
  const longest = Math.max(...chapters.map((chapter) => chapter.length));
  const deck = Array.from({ length: longest }, (_, index) =>
    chapters.flatMap((chapter) => chapter[index] ?? []),
  ).flat();
  let next = 0;
  const draw = () => deck[next++ % deck.length];

  const parts = [...new Set(slots.map((slot) => slot.part))];
  return parts.map((part) => {
    const own = slots.flatMap((slot, index) => (slot.part === part ? [index] : []));
    const first = draw();
    const isText = slots[own[0]].kind === "text";
    const lessonIds = isText
      ? [first, ...byChapter.get(first.chapterId)!].slice(0, MAX_TEXT_LESSONS + 1)
      : [first, ...own.slice(1).map(draw)];
    return { slots: own, lessonIds: [...new Set(lessonIds.map((lesson) => lesson.id))] };
  });
}

const ARGUMENT_TASK =
  "כתבו טענה ברורה, נימוק אחד לעמדתכם ונימוק אחד לעמדה המנוגדת. בססו כל נימוק על מושג מאזרחות.";

/** The rubric gives points for both sides, so the question must ask for both. */
export const withArgumentTask = (prompt: string) =>
  /מנוגדת|נגדית|הפוכה|עמדה (?:האחרת|השנייה)/.test(prompt) ? prompt : `${prompt}\n${ARGUMENT_TASK}`;

/** The first request for all places of a part, and two more for what is still missing. */
const MAX_ROUNDS = 3;

/** Places without a question, in groups that do not have enough questions yet. */
function missingSlots(draft: ExamDraft, batch: ExamBatch, parts: WrittenExamPart[]) {
  const has = (index: number) => draft.questions?.[index] !== undefined;
  return batch.slots.filter((index) => {
    if (has(index)) return false;
    const { part, group } = draft.slots[index];
    const filled = batch.slots.filter(
      (other) =>
        has(other) && draft.slots[other].part === part && draft.slots[other].group === group,
    ).length;
    return filled < parts[part].groups[group].required;
  });
}

/**
 * Chooses a concept for each question. A student can only present what the material defines, so
 * that comes first. Then a lesson that this part did not ask about, and concepts with more to
 * say. The order is random otherwise.
 */
function conceptPicker(source: QuestionSource, used: { concepts: string[]; lessons: string[] }) {
  const lessons = new Set(used.lessons);
  let left = source.concepts.filter((concept) => !used.concepts.includes(concept.id));
  return (kind: SlotKind) => {
    const score = (concept: QuestionConcept) =>
      (kind !== "closed" && concept.isDefined ? 4 : 0) +
      (lessons.has(concept.lessonId) ? 0 : 2) +
      (concept.statements.length > 1 ? 1 : 0);
    const best = left.toSorted((a, b) => score(b) - score(a))[0];
    if (!best) return undefined;
    left = left.filter((concept) => concept !== best);
    lessons.add(best.lessonId);
    return best.id;
  };
}

/**
 * Writes the questions. `save` is called after every answer of the AI, and `draft` is what an
 * earlier run saved. Returns null when `canStart` stopped the work before the end.
 */
export async function composeExam({
  draft: saved,
  parts,
  lessons,
  avoid,
  style,
  isCopied,
  loadSource,
  save,
  canStart,
  ask,
  random,
}: {
  draft: ExamDraft;
  parts: WrittenExamPart[];
  lessons: ExamLesson[];
  /** Questions of earlier exams. */
  avoid: string[];
  style: string | undefined;
  /** Whether a text repeats an official exam that the student uploaded. */
  isCopied: (text: string) => boolean;
  loadSource: (lessonIds: string[]) => Promise<QuestionSource>;
  save: (draft: ExamDraft) => Promise<void>;
  canStart: () => boolean;
  ask: AskAi;
  random?: Random;
}): Promise<{ slot: ExamSlot; question: ExamItem }[] | null> {
  let draft = saved.batches
    ? saved
    : { ...saved, batches: planBatches(saved.slots, lessons, random) };
  const batches = draft.batches!;
  if (batches.length === 0) {
    throw new IngestionError("אין כרגע בחומרים שלך מידע על הנושאים של הבחינה.", "manual");
  }

  for (const [index, batch] of batches.entries()) {
    for (;;) {
      const round = draft.rounds?.[index] ?? 0;
      const missing = round === 0 ? batch.slots : missingSlots(draft, batch, parts);
      if (missing.length === 0) break;
      if (round >= MAX_ROUNDS) {
        throw new IngestionError(
          "ה־AI לא הצליח לכתוב מספיק שאלות טובות מהחומר הזה. אפשר לנסות שוב או לבחור עוד נושאים.",
          "manual",
        );
      }
      if (!canStart()) return null;
      const written = Object.values(draft.questions ?? {});
      const source = await loadSource(batch.lessonIds);
      const pick = conceptPicker(source, {
        concepts: written.map((question) => question.conceptId),
        lessons: batch.slots.flatMap((slot) => draft.questions?.[slot]?.lessonId ?? []),
      });
      const answers = await generateQuestions(
        {
          source,
          specs: missing.map((index) => {
            const slot = draft.slots[index];
            return toSpec(slot, FREE_CHOICE.includes(slot.kind) ? undefined : pick(slot.kind));
          }),
          avoid: [...written.map((question) => question.prompt), ...avoid],
          style,
        },
        ask,
      );
      const questions = { ...draft.questions };
      for (const question of answers) {
        if (question.type !== "multiple-choice" && question.type !== "open") continue;
        const slot = missing[question.spec];
        if (slot === undefined || isCopied(`${question.passage ?? ""}\n${question.prompt}`))
          continue;
        questions[slot] =
          draft.slots[slot].kind === "argument"
            ? { ...question, prompt: withArgumentTask(question.prompt) }
            : question;
      }
      const rounds = batches.map((_, other) => (draft.rounds?.[other] ?? 0) + +(other === index));
      draft = { ...draft, questions, rounds };
      await save(draft);
    }
  }
  return draft.slots.flatMap((slot, index) => {
    const question = draft.questions?.[index];
    return question ? [{ slot, question }] : [];
  });
}
