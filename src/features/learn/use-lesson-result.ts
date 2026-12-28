"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { callApi } from "@/lib/api/client";
import { checkPoints, FINISH_POINTS } from "@/lib/points";
import { addPoints } from "@/lib/shown-points";
import type { Lesson } from "@/types/domain";

/** A phone often loses the network for a moment, so the save is tried again after each of these. */
const TRY_AGAIN_MS = [1000, 2000];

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
    addPoints(value ? FINISH_POINTS : -FINISH_POINTS);
    setError(null);
    setIsSaving(true);
    const save = () =>
      callApi(`/api/lessons/${encodeURIComponent(lesson.id)}/progress`, {
        method: "PUT",
        body: { completed: value },
      });
    let result = await save();
    for (const delay of TRY_AGAIN_MS) {
      if (result.ok || (result.status > 0 && result.status < 500)) break;
      await new Promise((resolve) => setTimeout(resolve, delay));
      result = await save();
    }
    setIsSaving(false);
    if (result.ok) return router.refresh();
    saved.current = !value;
    show(!value);
    addPoints(value ? -FINISH_POINTS : FINISH_POINTS);
    setError(result.message);
  }

  return {
    completed,
    checkScore,
    isSaving,
    error,
    setCompleted,
    addCheck(score) {
      const best = Math.max(checkScore ?? 0, score);
      addPoints(checkPoints(best) - checkPoints(checkScore));
      setCheckScore(best);
      if (saved.current) router.refresh();
      else void setCompleted(true);
    },
  };
}
