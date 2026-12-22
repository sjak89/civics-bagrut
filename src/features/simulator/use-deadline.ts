"use client";

import { useEffect, useState } from "react";

import { callApi } from "@/lib/api/client";

/**
 * Seconds until the deadline, or null without one. `expired` waits for the first measurement,
 * so a device with a wrong clock does not end an exam. The deadline belongs to the server, so the
 * difference between its clock and the clock of the device is measured and taken into account.
 */
export function useDeadline(examId: string, deadlineAt: string | null) {
  const [offset, setOffset] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!deadlineAt) return;
    let stopped = false;
    const measure = async () => {
      if (document.visibilityState !== "visible") return;
      const sentAt = Date.now();
      const result = await callApi<{ now: string }>(`/api/exams/${examId}/status`);
      if (result.ok && !stopped) {
        setOffset(Date.parse(result.data.now) - (sentAt + Date.now()) / 2);
      }
    };
    void measure();
    // The clock of a device may have been changed while the page was in the background.
    document.addEventListener("visibilitychange", measure);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", measure);
    };
  }, [examId, deadlineAt]);

  useEffect(() => {
    if (!deadlineAt) return;
    const tick = () =>
      setSecondsLeft(
        Math.max(0, Math.ceil((Date.parse(deadlineAt) - Date.now() - (offset ?? 0)) / 1000)),
      );
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 500);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [deadlineAt, offset]);

  return { secondsLeft, expired: offset !== null && secondsLeft === 0 };
}
