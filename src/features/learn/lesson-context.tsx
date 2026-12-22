"use client";

import * as React from "react";

import { callApi, type ApiResult } from "@/lib/api/client";
import type {
  KnowledgeSource,
  LessonAnswer,
  LessonMark,
  LessonMarkKind,
  LessonQuestionKind,
} from "@/types/domain";

/** What the ask dialog is about: a paragraph, and maybe some words that were selected in it. */
export interface AskTarget {
  blockId: string;
  paragraph: string;
  quote?: string;
}

interface LessonState {
  sources: Record<string, KnowledgeSource>;
  marks: LessonMark[];
  answers: LessonAnswer[];
  /** A bookmark or highlight that was not saved, in Hebrew. */
  markError: string | null;
  addMark(kind: LessonMarkKind, blockId: string, text: string): Promise<void>;
  removeMark(mark: LessonMark): Promise<void>;
  asking: AskTarget | null;
  setAsking(target: AskTarget | null): void;
  ask(
    target: AskTarget,
    kind: LessonQuestionKind,
    question?: string,
  ): Promise<ApiResult<LessonAnswer>>;
}

const LessonContext = React.createContext<LessonState | null>(null);

export function useLesson() {
  const value = React.useContext(LessonContext);
  if (!value) throw new Error("useLesson needs a LessonProvider");
  return value;
}

/** The student's own additions to a lesson: marks and questions. Changes show before they are saved. */
export function LessonProvider({
  lessonId,
  sources,
  initialMarks,
  initialAnswers,
  children,
}: {
  lessonId: string;
  sources: Record<string, KnowledgeSource>;
  initialMarks: LessonMark[];
  initialAnswers: LessonAnswer[];
  children: React.ReactNode;
}) {
  const [marks, setMarks] = React.useState(initialMarks);
  const [answers, setAnswers] = React.useState(initialAnswers);
  const [markError, setMarkError] = React.useState<string | null>(null);
  const [asking, setAsking] = React.useState<AskTarget | null>(null);
  const path = `/api/lessons/${encodeURIComponent(lessonId)}`;

  async function addMark(kind: LessonMarkKind, blockId: string, text: string) {
    const temporary: LessonMark = { id: crypto.randomUUID(), kind, blockId, text };
    setMarkError(null);
    setMarks((current) => [...current, temporary]);
    const result = await callApi<{ id: string }>(`${path}/marks`, {
      body: { kind, blockId, text },
    });
    if (result.ok) {
      setMarks((current) =>
        current.map((mark) => (mark === temporary ? { ...mark, id: result.data.id } : mark)),
      );
    } else {
      setMarks((current) => current.filter((mark) => mark !== temporary));
      setMarkError(result.message);
    }
  }

  async function removeMark(mark: LessonMark) {
    setMarkError(null);
    setMarks((current) => current.filter((item) => item.id !== mark.id));
    const result = await callApi(`${path}/marks`, { method: "DELETE", body: { id: mark.id } });
    if (!result.ok) {
      setMarks((current) => [...current, mark]);
      setMarkError(result.message);
    }
  }

  async function ask(target: AskTarget, kind: LessonQuestionKind, question?: string) {
    const result = await callApi<LessonAnswer>(`${path}/ask`, {
      body: { blockId: target.blockId, kind, question, quote: target.quote },
    });
    if (result.ok) setAnswers((current) => [...current, result.data]);
    return result;
  }

  return (
    <LessonContext
      value={{ sources, marks, answers, markError, addMark, removeMark, asking, setAsking, ask }}
    >
      {children}
    </LessonContext>
  );
}
