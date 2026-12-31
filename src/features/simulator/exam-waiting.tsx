"use client";

import { LoaderCircle, PenLine, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { SkeletonText } from "@/components/shared/page-skeleton";
import { Button } from "@/components/ui/button";
import { callApi, SAVE_MS } from "@/lib/api/client";
import type { WrittenExamStatus } from "@/types/domain";

const POLL_MS = 2500;
const SLOW_POLL_MS = 10_000;
const SLOW_AFTER = 40;

const texts = {
  preparing: {
    title: "כותבים לך בחינה מהחומרים שלך",
    text: "זה לוקח בדרך כלל כמה דקות. אפשר לצאת ולחזור, הכתיבה ממשיכה.",
  },
  grading: {
    title: "בודקים את התשובות שלך",
    text: "כל תשובה נבדקת לפי מחוון. אפשר לצאת ולחזור, הבדיקה ממשיכה.",
  },
};

/** Follows an exam that is being written or graded, until the page has something new to show. */
export function ExamWaiting({
  examId,
  status,
  isStopped,
  error,
}: {
  examId: string;
  status: "preparing" | "grading";
  isStopped: boolean;
  error: string | null;
}) {
  const router = useRouter();
  const [stopped, setStopped] = useState(isStopped);
  const [message, setMessage] = useState(error);
  const finished = useEffectEvent(() => router.refresh());

  useEffect(() => {
    if (stopped) return;
    let timer: number;
    let left = false;
    let count = 0;
    const poll = async () => {
      const result = await callApi<{
        status: WrittenExamStatus;
        isStopped: boolean;
        error: string | null;
      }>(`/api/exams/${examId}/status`, { timeoutMs: SAVE_MS });
      if (left) return;
      if (result.ok) {
        setMessage(result.data.error);
        if (result.data.status !== status) return finished();
        if (result.data.isStopped) return setStopped(true);
      }
      timer = window.setTimeout(poll, ++count > SLOW_AFTER ? SLOW_POLL_MS : POLL_MS);
    };
    // At once: this also continues work that stopped in the middle.
    timer = window.setTimeout(poll, 0);
    return () => {
      left = true;
      window.clearTimeout(timer);
    };
  }, [examId, status, stopped]);

  async function retry() {
    setMessage(null);
    const result = await callApi(`/api/exams/${examId}/retry`);
    if (result.ok) setStopped(false);
    else setMessage(result.message);
  }

  if (stopped) {
    return (
      <div className="space-y-4">
        <Notice variant="error" role="alert">
          {message ?? "העבודה נעצרה."}
          {status === "grading" && " התשובות שלך שמורות."}
        </Notice>
        <Button onClick={retry}>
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
        {texts[status].title}
      </p>
      <p className="mt-1.5 max-w-[44ch] leading-relaxed text-muted-foreground">
        {message ?? texts[status].text}
      </p>
      {/* The place of what is on its way. */}
      <SkeletonText lines={5} className="mt-8 w-full max-w-2xl" />
    </div>
  );
}
