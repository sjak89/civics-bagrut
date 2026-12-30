"use client";

import { LoaderCircle, PenLine, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { SkeletonText } from "@/components/shared/page-skeleton";
import { Button } from "@/components/ui/button";
import { callApi, SAVE_MS } from "@/lib/api/client";

const POLL_MS = 4000;
const SLOW_POLL_MS = 15_000;
const SLOW_AFTER = 30;

type Phase = "idle" | "writing" | "done" | "failed";

/** Asks for the text of a lesson, and follows it until it is ready. */
function useLessonWriting(lessonId: string, initial: Phase, onDone: () => void) {
  const path = `/api/lessons/${encodeURIComponent(lessonId)}`;
  const [phase, setPhase] = useState<Phase>(initial);
  const [message, setMessage] = useState<string | null>(null);
  const finished = useEffectEvent(onDone);

  async function start() {
    setMessage(null);
    setPhase("writing");
    const result = await callApi(`${path}/write`);
    if (!result.ok) {
      setPhase("failed");
      setMessage(result.message);
    }
  }

  useEffect(() => {
    if (phase !== "writing") return;
    let timer: number;
    let stopped = false;
    let count = 0;
    const poll = async () => {
      const result = await callApi<{ isWriting: boolean; error: string | null }>(`${path}/status`, {
        timeoutMs: SAVE_MS,
      });
      if (stopped) return;
      if (result.ok) {
        setMessage(result.data.error);
        if (!result.data.isWriting) {
          setPhase(result.data.error ? "failed" : "done");
          if (!result.data.error) finished();
          return;
        }
      }
      timer = window.setTimeout(poll, ++count > SLOW_AFTER ? SLOW_POLL_MS : POLL_MS);
    };
    timer = window.setTimeout(poll, POLL_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [phase, path]);

  return { phase, message, start };
}

/** The first text of a lesson. Opening the lesson is what asks for it. */
export function LessonWriter({
  lessonId,
  isWriting,
  error,
}: {
  lessonId: string;
  isWriting: boolean;
  error: string | null;
}) {
  const router = useRouter();
  const initial = error ? "failed" : isWriting ? "writing" : "idle";
  const { phase, message, start } = useLessonWriting(lessonId, initial, () => router.refresh());
  const begin = useEffectEvent(start);

  useEffect(() => {
    if (initial !== "idle") return;
    // Deferred, so that leaving at once does not ask for anything.
    const timer = window.setTimeout(() => void begin(), 0);
    return () => window.clearTimeout(timer);
  }, [initial]);

  if (phase === "failed") {
    return (
      <div className="space-y-4">
        <Notice variant="error" role="alert">
          {message ?? error ?? "השיעור לא נכתב."}
        </Notice>
        <Button onClick={start}>
          <RefreshCw aria-hidden />
          ניסיון חוזר
        </Button>
      </div>
    );
  }
  return (
    <div role="status" className="flex flex-col items-center px-4 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-ai-soft text-ai">
        <PenLine className="size-6" aria-hidden />
      </span>
      <p className="mt-4 flex items-center gap-2 text-lg font-semibold">
        <LoaderCircle className="size-5 animate-spin text-ai" aria-hidden />
        כותבים את השיעור מהחומרים שלך
      </p>
      <p className="mt-1.5 max-w-[44ch] leading-relaxed text-muted-foreground">
        {message ??
          "זה קורה רק בפעם הראשונה, ויכול לקחת כמה דקות. אפשר לצאת ולחזור, הכתיבה ממשיכה."}
      </p>
      {/* The place of what is on its way. */}
      <SkeletonText lines={5} className="mt-8 w-full max-w-2xl" />
    </div>
  );
}

/** Above a lesson that no longer matches the student's documents. */
export function LessonUpdate({
  lessonId,
  isWriting,
  hasMaterial,
}: {
  lessonId: string;
  isWriting: boolean;
  hasMaterial: boolean;
}) {
  const router = useRouter();
  const { phase, message, start } = useLessonWriting(
    lessonId,
    isWriting ? "writing" : "idle",
    // The text is not replaced while the student reads it.
    () => {},
  );
  if (!hasMaterial) {
    return (
      <Notice variant="warning">
        הקבצים שמהם נכתב השיעור נמחקו. הטקסט נשאר כאן, אבל אי אפשר לפתוח את המקורות שלו.
      </Notice>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-ai-soft px-4 py-3">
      <p role="status" className="min-w-0 flex-1 basis-60 text-sm leading-relaxed text-ai">
        {phase === "done"
          ? "השיעור עודכן לפי החומר החדש."
          : phase === "writing"
            ? (message ?? "מעדכנים את השיעור לפי החומר החדש. אפשר להמשיך לקרוא בינתיים.")
            : (message ?? "החומרים שלך בנושא הזה השתנו מאז שהשיעור נכתב.")}
      </p>
      {phase === "done" && (
        <Button size="sm" variant="ai" onClick={() => router.refresh()}>
          הצגת הגרסה החדשה
        </Button>
      )}
      {(phase === "idle" || phase === "failed") && (
        <Button size="sm" variant="ai" onClick={start}>
          עדכון השיעור
        </Button>
      )}
    </div>
  );
}
