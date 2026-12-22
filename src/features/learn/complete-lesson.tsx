"use client";

import { Check, CircleCheck, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { callApi } from "@/lib/api/client";

export function CompleteLesson({ lessonId, completed }: { lessonId: string; completed: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    setError(null);
    startTransition(async () => {
      const result = await callApi(`/api/lessons/${encodeURIComponent(lessonId)}/progress`, {
        method: "PUT",
        body: { completed: !completed },
      });
      if (result.ok) router.refresh();
      else setError(result.message);
    });
  }

  return (
    <div>
      <Button
        variant={completed ? "secondary" : "default"}
        aria-pressed={completed}
        disabled={pending}
        onClick={toggle}
      >
        {pending ? (
          <LoaderCircle className="animate-spin" aria-hidden />
        ) : completed ? (
          <CircleCheck className="text-success" aria-hidden />
        ) : (
          <Check aria-hidden />
        )}
        {completed ? "השיעור הושלם" : "סימון השיעור כהושלם"}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
