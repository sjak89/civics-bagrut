"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { PracticeAnswer, PracticeAnswerRequest } from "@/features/practice/answer-schema";
import { callApi } from "@/lib/api/client";
import type { PracticeMode } from "@/types/domain";

export type AnswerSaveState = { status: "saved" | "saving" } | { status: "error"; message: string };

/**
 * Sends answers one by one, in order, without holding up the practice. After a failure
 * the unsent answers wait for the next answer or for `retry`.
 */
export function useAnswerSaver(mode: PracticeMode, totalItems: number) {
  const [state, setState] = useState<AnswerSaveState>({ status: "saved" });
  const queue = useRef<PracticeAnswerRequest[]>([]);
  const sending = useRef(false);
  const sessionId = useRef<string | null>(null);

  const flush = useCallback(async () => {
    if (sending.current || queue.current.length === 0) return;
    sending.current = true;
    setState({ status: "saving" });
    while (queue.current.length > 0) {
      const result = await callApi("/api/practice/answers", { body: queue.current[0] });
      if (!result.ok) {
        sending.current = false;
        setState({ status: "error", message: result.message });
        return;
      }
      queue.current.shift();
    }
    sending.current = false;
    setState({ status: "saved" });
  }, []);

  const save = useCallback(
    (position: number, answer: PracticeAnswer) => {
      sessionId.current ??= crypto.randomUUID();
      queue.current.push({ sessionId: sessionId.current, mode, totalItems, position, answer });
      void flush();
    },
    [flush, mode, totalItems],
  );

  /** The next answer opens a new session. */
  const startOver = useCallback(() => {
    sessionId.current = null;
  }, []);

  // Warns before closing the tab while an answer is still on its way.
  const unsaved = state.status !== "saved";
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  return { state, save, retry: flush, startOver };
}
