import { createHash } from "node:crypto";

import type { LessonBlock, LessonContent } from "@/types/domain";

/**
 * An id that depends only on the words. A paragraph that a rewrite leaves as it was keeps
 * its bookmark, highlights and answers.
 */
export function createBlockIds() {
  const used = new Map<string, number>();
  return (kind: string, text: string) => {
    const base = `${kind}-${createHash("sha256").update(text).digest("hex").slice(0, 10)}`;
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };
}

/** Every block of a lesson, in reading order, with all of its words. */
export function blocksOf(content: LessonContent): LessonBlock[] {
  const join = (...parts: string[]) => parts.filter(Boolean).join("\n");
  const as = (block: LessonBlock, text: string) => ({
    id: block.id,
    factIds: block.factIds,
    text,
  });
  return [
    ...(content.intro ? [content.intro] : []),
    ...content.sections.flatMap((section) => section.blocks),
    ...content.visuals.map((item) =>
      as(item, join(item.text, ...item.items.map((part) => `${part.label}: ${part.detail}`))),
    ),
    ...content.simple,
    ...content.definitions.map((item) => as(item, `${item.term}: ${item.text}`)),
    ...content.examples.map((item) => as(item, join(item.title, item.text))),
    ...content.distinctions.map((item) =>
      as(
        item,
        join(
          `${item.first} / ${item.second}`,
          ...item.rows.map((row) => `${row.aspect}: ${row.first} / ${row.second}`),
          item.text,
        ),
      ),
    ),
    ...content.connections.map((item) => as(item, `${item.concept}: ${item.text}`)),
    ...content.mistakes.map((item) => as(item, join(item.mistake, item.text))),
    ...content.examQuestions.map((item) =>
      as(item, join(item.text, ...item.criteria, item.answer)),
    ),
    ...content.keyPoints,
    ...content.conflicts,
  ];
}

/** Every fact that the lesson refers to. */
export function factIdsOf(content: LessonContent) {
  return [
    ...new Set([
      ...blocksOf(content).flatMap((block) => block.factIds),
      ...content.quiz.flatMap((question) => question.factIds),
    ]),
  ];
}
