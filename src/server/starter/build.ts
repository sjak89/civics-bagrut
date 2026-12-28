import "server-only";

import { randomUUID } from "node:crypto";

import { conceptKey } from "@/server/ai/merge";
import { toWords } from "@/server/ingestion/text";
import { blocksOf, createBlockIds } from "@/server/lessons/content";
import type { Difficulty, LessonBlock, LessonContent, RubricCriterion } from "@/types/domain";

import { GOVERNMENT_MATERIAL } from "./material/government";
import { RIGHTS_MATERIAL } from "./material/rights";
import { SOCIETY_MATERIAL } from "./material/society";
import { STATE_MATERIAL } from "./material/state";
import { parseMaterial, type StarterLesson } from "./parse";

export const STARTER_LESSONS = [
  STATE_MATERIAL,
  SOCIETY_MATERIAL,
  RIGHTS_MATERIAL,
  GOVERNMENT_MATERIAL,
].flatMap(parseMaterial);

export const STARTER_HASH = "starter-material";
export const STARTER_FILE = "סיכום מוכן לבגרות.txt";
const STARTER_TITLE = "סיכום מוכן לבגרות, שנכתב על ידי AI";

/** The syllabus lessons, as they are in the database. */
export interface SyllabusLesson {
  id: string;
  title: string;
  chapterId: string;
  chapterTitle: string;
}

interface PlacedConcept {
  id: string;
  name: string;
  facts: { id: string; statementId: string; kind: string; text: string }[];
}

const PREFIXES = /^[ובכלמשה]{1,2}(?=\p{L}{3})/u;
const stems = (text: string) =>
  new Set(
    toWords(text)
      .filter((word) => word.length >= 3)
      .map((word) => word.replace(PREFIXES, "")),
  );

/** The facts of the concept that shares the most words with a text. */
function sourceOf(text: string, concepts: PlacedConcept[]) {
  const words = stems(text);
  const scored = concepts.map((concept) => {
    const known = stems([concept.name, ...concept.facts.map((fact) => fact.text)].join(" "));
    return { concept, score: [...words].filter((word) => known.has(word)).length };
  });
  return scored.sort((a, b) => b.score - a.score)[0].concept.facts.map((fact) => fact.id);
}

/** Puts the correct option in a place that differs between questions and never changes. */
function placeOptions([correct, ...wrong]: string[], turn: number) {
  const correctIndex = (turn * 7 + 3) % (wrong.length + 1);
  return { options: wrong.toSpliced(correctIndex, 0, correct), correctIndex };
}

function lessonContent(lesson: StarterLesson, concepts: PlacedConcept[], turn: number) {
  const nextId = createBlockIds();
  const block = (kind: string, text: string, factIds: string[] = []): LessonBlock => ({
    id: nextId(kind, text),
    text,
    factIds,
  });
  const content: LessonContent = {
    version: 1,
    minutes: 1,
    intro: block("intro", lesson.intro),
    sections: concepts.map((concept) => ({
      title: concept.name,
      blocks: concept.facts.map((fact) => block("p", fact.text, [fact.id])),
    })),
    visuals: [],
    simple: lesson.simple.map((text) => block("simple", text)),
    definitions: concepts.flatMap((concept) =>
      concept.facts
        .filter((fact) => fact.kind === "definition")
        .map((fact) => ({ ...block("def", fact.text, [fact.id]), term: concept.name })),
    ),
    examples: lesson.examples.map(({ title, text }) => ({ ...block("example", text), title })),
    connections: [],
    mistakes: lesson.mistakes.map(({ mistake, correction }) => ({
      ...block("mistake", correction, sourceOf(`${mistake} ${correction}`, concepts)),
      mistake,
    })),
    distinctions: [],
    examQuestions: lesson.examQuestions.map(({ question, criteria, answer }) => ({
      ...block("question", question, sourceOf(answer, concepts)),
      criteria,
      answer,
    })),
    keyPoints: lesson.keyPoints.map((text) => block("key", text, sourceOf(text, concepts))),
    quiz: lesson.quiz.map(({ question, options, explanation }, index) => ({
      question,
      ...placeOptions(options, turn + index),
      explanation,
      factIds: sourceOf(`${question} ${options[0]} ${explanation}`, concepts),
    })),
    conflicts: [],
    gaps: [],
  };
  const words = blocksOf(content).reduce((sum, item) => sum + toWords(item.text).length, 0);
  content.minutes = Math.max(3, Math.round(words / 130 + content.quiz.length / 2));
  return content;
}

/** Criteria of equal worth that add up to 100. The last one is about the case. */
function rubricOf(criteria: string[]): RubricCriterion[] {
  const share = Math.floor(100 / criteria.length);
  return criteria.map((text, index) => ({
    text,
    points: index === 0 ? 100 - share * (criteria.length - 1) : share,
    kind: criteria.length > 1 && index === criteria.length - 1 ? "application" : "knowledge",
  }));
}

const LINKS = /^\s*,?\s*(הוא|היא|הם|הן)\s+/u;
const PAIRS = 4;

/** A definition without the concept's name at its start, or null when it has another form. */
function withoutName(name: string, text: string) {
  if (!text.startsWith(name)) return null;
  const rest = text.slice(name.length);
  return LINKS.test(rest) && !rest.includes(name) ? rest.replace(LINKS, "") : null;
}

/**
 * Everything that a new account starts with: a document, the concepts and facts in it, a written
 * lesson for each lesson of the syllabus, and practice questions. Nothing here needs the AI.
 */
export function buildStarterMaterial(userId: string, syllabus: SyllabusLesson[]) {
  const documentId = randomUUID();
  const placeOf = new Map(syllabus.map((lesson) => [lesson.id, lesson]));
  const lessons = STARTER_LESSONS.flatMap((lesson) => {
    const place = placeOf.get(lesson.id);
    return place ? [{ ...lesson, place }] : [];
  });
  const chapterIds = [...new Set(lessons.map((lesson) => lesson.place.chapterId))];
  const pages = chapterIds.map((chapterId, index) => {
    const own = lessons.filter((lesson) => lesson.place.chapterId === chapterId);
    const text = own.map((lesson) =>
      [
        lesson.place.title,
        ...lesson.concepts.flatMap((concept) => [
          concept.name,
          ...concept.statements.map((statement) => `- ${statement.text}`),
        ]),
      ].join("\n"),
    );
    return {
      number: index + 1,
      section_id: randomUUID(),
      title: own[0].place.chapterTitle,
      text: text.join("\n\n"),
    };
  });

  const concepts: object[] = [];
  const facts: object[] = [];
  const contents: { lesson_id: string; content: LessonContent }[] = [];
  const questions: object[] = [];
  const pairs = new Map<string, { term: string; definition: string; factIds: string[] }[]>();
  let turn = 0;
  const question = (lessonId: string | null, chapterId: string, topic: string, value: object) =>
    questions.push({
      id: `q-${randomUUID()}`,
      lesson_id: lessonId,
      chapter_id: chapterId,
      topic,
      ...value,
    });

  for (const lesson of lessons) {
    const { place } = lesson;
    const page = pages[chapterIds.indexOf(place.chapterId)];
    const placed = lesson.concepts.map((concept, position): PlacedConcept => {
      const id = randomUUID();
      concepts.push({
        id,
        name: concept.name,
        name_key: conceptKey(concept.name),
        chapter_id: place.chapterId,
        lesson_id: lesson.id,
        position: position + 1,
      });
      return {
        id,
        name: concept.name,
        facts: concept.statements.map((statement, index) => {
          const fact = { id: randomUUID(), statementId: randomUUID(), ...statement };
          facts.push({
            id: fact.id,
            statement_id: fact.statementId,
            concept_id: id,
            section_id: page.section_id,
            page: page.number,
            position: index + 1,
            kind: fact.kind,
            text: fact.text,
          });
          return fact;
        }),
      };
    });
    const content = lessonContent(lesson, placed, turn);
    contents.push({ lesson_id: lesson.id, content });

    const ask = (topic: string, value: object) =>
      question(lesson.id, place.chapterId, topic, value);
    content.quiz.forEach((item, index) =>
      ask(place.title, {
        question_type: "multiple-choice",
        difficulty: (Math.min(index, 2) + 1) as Difficulty,
        prompt: item.question,
        options: item.options,
        correct_index: item.correctIndex,
        explanation: item.explanation,
        fact_ids: item.factIds,
      }),
    );
    for (const item of content.examQuestions) {
      ask(place.title, {
        question_type: "open",
        difficulty: ([2, 3, 1] as const)[turn % 3],
        prompt: item.text,
        rubric: rubricOf(item.criteria),
        model_answer: item.answer,
        fact_ids: item.factIds,
      });
    }
    for (const concept of placed) {
      for (const fact of concept.facts.filter(({ kind }) => kind === "definition")) {
        const definition = withoutName(concept.name, fact.text);
        if (!definition) continue;
        ask(concept.name, {
          question_type: "fill-blank",
          difficulty: ([1, 2, 3] as const)[questions.length % 3],
          prompt: fact.text.replace(concept.name, "____"),
          answers: [concept.name],
          explanation: fact.text,
          fact_ids: [fact.id],
        });
        const list = pairs.get(place.chapterId) ?? [];
        list.push({ term: concept.name, definition, factIds: [fact.id] });
        pairs.set(place.chapterId, list);
      }
    }
    turn++;
  }
  let matching = 0;
  for (const [chapterId, list] of pairs) {
    const title = pages[chapterIds.indexOf(chapterId)].title;
    for (let start = 0; start + 3 <= list.length; start += PAIRS) {
      const group = list.slice(start, start + PAIRS);
      question(null, chapterId, title, {
        question_type: "matching",
        difficulty: ([1, 2, 3] as const)[matching++ % 3],
        prompt: "התאימו כל מושג להגדרה שלו.",
        pairs: group.map(({ term, definition }) => ({ term, definition })),
        fact_ids: group.flatMap((item) => item.factIds),
      });
    }
  }

  const text = [STARTER_TITLE, ...pages.map((page) => `${page.title}\n\n${page.text}`)].join(
    "\n\n",
  );
  const storagePath = `${userId}/${documentId}.txt`;
  return {
    text,
    storagePath,
    material: {
      document: {
        id: documentId,
        file_name: STARTER_FILE,
        title: STARTER_TITLE,
        size_bytes: Buffer.byteLength(text),
        storage_path: storagePath,
        content_hash: STARTER_HASH,
      },
      pages,
      concepts,
      facts,
      contents,
      questions,
    },
  };
}
