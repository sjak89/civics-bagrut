"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Notice } from "@/components/shared/notice";
import { callApi } from "@/lib/api/client";
import { countLabel } from "@/lib/format";

/** Open answers that were saved while the AI was not available. */
export function WaitingAnswers({ count }: { count: number }) {
  const router = useRouter();
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function grade() {
    setBusy(true);
    setError(null);
    const result = await callApi("/api/practice/waiting");
    setBusy(false);
    if (result.ok) router.refresh();
    else setError(result.message);
  }

  return (
    <Notice variant="disconnected" role="status">
      <p>
        {countLabel(count, "תשובה פתוחה אחת נשמרה ומחכה", "תשובות פתוחות נשמרו ומחכות")} לבדיקה.
        {error && ` ${error}`}
      </p>
      <button
        type="button"
        disabled={isBusy}
        onClick={grade}
        className="min-h-10 font-semibold underline underline-offset-4 disabled:opacity-60"
      >
        {isBusy ? "בודקים" : "לבדוק עכשיו"}
      </button>
    </Notice>
  );
}
