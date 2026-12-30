"use client";

import { ClipboardCheck, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { SkeletonText } from "@/components/shared/page-skeleton";
import { Card } from "@/components/ui/card";
import { callApi, SAVE_MS } from "@/lib/api/client";

const POLL_MS = 3000;
const SLOW_POLL_MS = 15_000;
const SLOW_AFTER = 40;

/** Follows the grading, which goes on when the page is closed, and then shows the report. */
export function ExamGrading({ examId, error }: { examId: string; error: string | null }) {
  const router = useRouter();
  const [message, setMessage] = useState(error);

  useEffect(() => {
    let timer: number;
    let isStopped = false;
    let count = 0;
    const poll = async () => {
      const result = await callApi<{ isGrading: boolean; error: string | null }>(
        `/api/oral-exam/${examId}/status`,
        { timeoutMs: SAVE_MS },
      );
      if (isStopped) return;
      if (result.ok) {
        setMessage(result.data.error);
        if (!result.data.isGrading) return router.refresh();
      }
      timer = window.setTimeout(poll, ++count > SLOW_AFTER ? SLOW_POLL_MS : POLL_MS);
    };
    timer = window.setTimeout(poll, 0);
    return () => {
      isStopped = true;
      window.clearTimeout(timer);
    };
  }, [examId, router]);

  return (
    <Card>
      <div role="status" className="flex flex-col items-center px-5 py-12 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-ai-soft text-ai">
          <ClipboardCheck className="size-6" aria-hidden />
        </span>
        <h2 className="mt-4 flex items-center gap-2 text-lg font-semibold">
          <LoaderCircle className="size-5 animate-spin text-ai" aria-hidden />
          בודקים את התשובות
        </h2>
        <p className="mt-1.5 max-w-[46ch] leading-relaxed text-muted-foreground">
          כל תשובה נבדקת לפי אותו מחוון. זה לוקח בדרך כלל דקה או שתיים. אפשר לצאת ולחזור, הדוח יחכה
          כאן.
        </p>
        {message && (
          <Notice variant="error" className="mt-5 text-start">
            {message}
          </Notice>
        )}
        {/* The place of what is on its way. */}
        <SkeletonText lines={5} className="mt-8 w-full max-w-2xl" />
      </div>
    </Card>
  );
}
