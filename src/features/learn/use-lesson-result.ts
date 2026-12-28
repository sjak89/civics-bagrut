"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { callApi } from "@/lib/api/client";
import type { Lesson } from "@/types/domain";

export interface LessonResult {
  completed: boolean;
  checkScore: number | null;
  isSaving: boolean;
  /** Why the lesson was not saved as finished, in Hebrew. */
  error: string | null;
  setCompleted(completed: boolean): Promise<void>;
  /** After the server graded and saved the check. Answering it finishes the lesson too. */
  addCheck(score: number): void;
}

/** Whether the lesson is finished and what its check gave. Shown at once, and then saved. */
export function useLessonResult(lesson: Lesson): LessonResult {
  const router = useRouter();
  const [completed, show] = useState(lesson.completed);
  const [checkScore, setCheckScore] = useState(lesson.checkScore);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A film that is already playing keeps the functions of an earlier render.
  const saved = useRef(lesson.completed);

  async function setCompleted(value: boolean) {
    if (saved.current === value) return;
    saved.current = value;
    show(value);
    setError(null);
    setIsSaving(true);
    const result = await callApi(`/api/lessons/${encodeURIComponent(lesson.id)}/progress`, {
      method: "PUT",
      body: { completed: value },
    });
    setIsSaving(false);
    if (result.ok) return router.refresh();
    saved.current = !value;
    show(!value);
    setError(result.message);
  }

  return {
    completed,
    checkScore,
    isSaving,
    error,
    setCompleted,
    addCheck(score) {
      setCheckScore((best) => Math.max(best ?? 0, score));
      if (saved.current) router.refresh();
      else void setCompleted(true);
    },
  };
}
