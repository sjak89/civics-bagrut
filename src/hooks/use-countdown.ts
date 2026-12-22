"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Counts down while `running`. Uses the clock, so a throttled tab does not drift. */
export function useCountdown(durationSeconds: number, running: boolean) {
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const remainingRef = useRef(durationSeconds);

  useEffect(() => {
    if (!running) return;
    const endsAt = Date.now() + remainingRef.current * 1000;
    const tick = () => {
      remainingRef.current = Math.max(0, (endsAt - Date.now()) / 1000);
      setSecondsLeft(Math.ceil(remainingRef.current));
    };
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [running]);

  const reset = useCallback(() => {
    remainingRef.current = durationSeconds;
    setSecondsLeft(durationSeconds);
  }, [durationSeconds]);

  return { secondsLeft, expired: secondsLeft <= 0, reset };
}
