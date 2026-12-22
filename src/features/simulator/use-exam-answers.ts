"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { callApi } from "@/lib/api/client";
import type { WrittenExamAnswer } from "@/types/domain";

const SAVE_AFTER_MS = 1000;
const RETRY_AFTER_MS = 4000;
/** One request may carry 64 KB, and a full answer in Hebrew takes 16 KB. */
const ANSWERS_PER_REQUEST = 3;
const EMPTY: WrittenExamAnswer = { text: "", selected: null, isFlagged: false };

export type SaveState = "saved" | "saving" | "offline" | "closed";
type Answers = Record<string, WrittenExamAnswer>;

/** Answers that did not reach the server yet, kept on the device until they do. */
const backupKey = (examId: string) => `exam-answers-${examId}`;

function readBackup(examId: string): Answers {
  try {
    return JSON.parse(localStorage.getItem(backupKey(examId)) ?? "{}");
  } catch {
    return {};
  }
}

function writeBackup(examId: string, answers: Answers) {
  try {
    if (Object.keys(answers).length === 0) localStorage.removeItem(backupKey(examId));
    else localStorage.setItem(backupKey(examId), JSON.stringify(answers));
  } catch {
    // Private browsing. The answers are still sent to the server.
  }
}

/**
 * The student's answers. Every change is sent a second after the last keystroke, one request at
 * a time, and again until it arrives. What was not sent survives closing the page.
 */
export function useExamAnswers(examId: string, initial: Answers) {
  const [answers, setAnswers] = useState(initial);
  const [state, setState] = useState<SaveState>("saved");
  const current = useRef(initial);
  const unsaved = useRef(new Set<string>());
  const sending = useRef<Promise<boolean> | null>(null);
  const timer = useRef<number | undefined>(undefined);
  /** Lets a failed request schedule the next one. */
  const schedule = useRef<(delay: number) => void>(() => {});

  const backUp = useCallback(() => {
    writeBackup(
      examId,
      Object.fromEntries([...unsaved.current].map((id) => [id, current.current[id] ?? EMPTY])),
    );
  }, [examId]);

  /** Sends everything that is waiting. False when something did not arrive. */
  const flush = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(timer.current);
    if (sending.current) {
      await sending.current;
      return unsaved.current.size > 0 ? flush() : true;
    }
    if (unsaved.current.size === 0) return true;
    const send = async () => {
      setState("saving");
      while (unsaved.current.size > 0) {
        const ids = [...unsaved.current].slice(0, ANSWERS_PER_REQUEST);
        ids.forEach((id) => unsaved.current.delete(id));
        const result = await callApi(`/api/exams/${examId}/answers`, {
          method: "PUT",
          body: {
            answers: ids.map((id) => {
              const { text, selected, isFlagged } = current.current[id] ?? EMPTY;
              return { questionId: id, text, selected, flagged: isFlagged };
            }),
          },
        });
        if (!result.ok) {
          if (result.code === "closed") {
            unsaved.current.clear();
            backUp();
            setState("closed");
            return false;
          }
          ids.forEach((id) => unsaved.current.add(id));
          backUp();
          setState("offline");
          schedule.current(RETRY_AFTER_MS);
          return false;
        }
        backUp();
      }
      setState("saved");
      return true;
    };
    sending.current = send();
    try {
      return await sending.current;
    } finally {
      sending.current = null;
    }
  }, [backUp, examId]);

  useEffect(() => {
    schedule.current = (delay) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), delay);
    };
    const leave = () => document.visibilityState === "hidden" && void flush();
    const online = () => void flush();
    document.addEventListener("visibilitychange", leave);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      window.removeEventListener("online", online);
      void flush();
    };
  }, [flush]);

  const change = useCallback(
    (id: string, value: Partial<WrittenExamAnswer>) => {
      current.current = {
        ...current.current,
        [id]: { ...EMPTY, ...current.current[id], ...value },
      };
      unsaved.current.add(id);
      setAnswers(current.current);
      setState((before) => (before === "closed" ? before : "saving"));
      backUp();
      schedule.current(SAVE_AFTER_MS);
    },
    [backUp],
  );

  // What an earlier visit could not send. Deferred: the server does not know this storage.
  useEffect(() => {
    const restore = window.setTimeout(() => {
      for (const [id, answer] of Object.entries(readBackup(examId))) {
        if (id in current.current) change(id, answer);
      }
    }, 0);
    return () => window.clearTimeout(restore);
  }, [change, examId]);

  // Warns before closing the tab while an answer is still on its way.
  const isWaiting = state === "saving" || state === "offline";
  useEffect(() => {
    if (!isWaiting) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isWaiting]);

  return { answers, state, change, flush };
}
