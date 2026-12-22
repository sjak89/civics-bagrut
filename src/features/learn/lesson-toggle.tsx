"use client";

import { CircleCheck, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { callApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import type { Lesson } from "@/types/domain";

/** The number or check mark beside a lesson. Pressing it saves the lesson as done or not. */
export function LessonToggle({
  lesson,
  number,
  isNext,
}: {
  lesson: Lesson;
  number: number;
  isNext: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    setError(null);
    startTransition(async () => {
      const result = await callApi(`/api/lessons/${encodeURIComponent(lesson.id)}/progress`, {
        method: "PUT",
        body: { completed: !lesson.completed },
      });
      if (result.ok) router.refresh();
      else setError(result.message);
    });
  }

  return (
    <>
      <button
        type="button"
        role="checkbox"
        aria-checked={lesson.completed}
        aria-label={`השלמת השיעור ${lesson.title}`}
        disabled={pending}
        onClick={toggle}
        className="group -m-2 grid size-11 shrink-0 place-items-center rounded-full"
      >
        {pending ? (
          <LoaderCircle className="size-6 animate-spin text-primary" aria-hidden />
        ) : lesson.completed ? (
          <CircleCheck className="size-7 text-success" strokeWidth={1.75} aria-hidden />
        ) : (
          <span
            className={cn(
              "grid size-7 place-items-center rounded-full border-2 text-[0.8125rem] font-semibold transition-colors group-hover:border-success group-hover:text-success",
              isNext ? "border-primary text-primary" : "border-input text-muted-foreground",
            )}
          >
            {number}
          </span>
        )}
      </button>
      {error && (
        <p role="alert" className="order-last basis-full text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
