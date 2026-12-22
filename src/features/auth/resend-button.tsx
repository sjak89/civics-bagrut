"use client";

import { useState } from "react";

import { callApi } from "@/lib/api/client";

/** Sends the confirmation email again. */
export function ResendButton({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "pending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setState("pending");
    setError(null);
    const result = await callApi("/api/auth/resend", { body: { email } });
    setState(result.ok ? "sent" : "idle");
    if (!result.ok) setError(result.message);
  }

  return (
    <div aria-live="polite">
      {state === "sent" ? (
        <p>שלחנו מייל נוסף.</p>
      ) : (
        <button
          type="button"
          onClick={resend}
          disabled={state === "pending"}
          className="min-h-10 font-semibold underline underline-offset-4 disabled:opacity-50"
        >
          {state === "pending" ? "שולחים" : "שליחת המייל שוב"}
        </button>
      )}
      {error && <p>{error}</p>}
    </div>
  );
}
