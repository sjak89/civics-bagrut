"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { routes } from "@/config/navigation";
import type { RoundInput } from "@/features/practice/schemas";
import { callApi } from "@/lib/api/client";

/** Creates a round and opens it. `starting` says which button was pressed. */
export function useStartRound() {
  const router = useRouter();
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOpening, startOpening] = useTransition();

  async function start(name: string, input: RoundInput) {
    setStarting(name);
    setError(null);
    const result = await callApi<{ id: string }>("/api/practice/rounds", { body: input });
    if (!result.ok) {
      setStarting(null);
      setError(result.message);
      return;
    }
    startOpening(() => {
      router.push(routes.practiceRound(result.data.id));
      setStarting(null);
    });
  }

  return { start, starting, isBusy: starting !== null || isOpening, error };
}
