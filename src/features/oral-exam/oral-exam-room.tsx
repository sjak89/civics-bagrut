"use client";

import { Clock, Mic, MicOff, PhoneOff, Play, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ExaminerAvatar } from "@/features/oral-exam/examiner-avatar";
import { useCountdown } from "@/hooks/use-countdown";
import { countLabel, formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OralExam } from "@/types/domain";

type Phase = "idle" | "active" | "ended";

/**
 * The full examination flow with voice switched off: the microphone button only
 * moves the demo forward. Phase 3 plugs SpeechGateway into startRecording and
 * stopRecording; the states and the layout stay the same.
 */
export function OralExamRoom({ exam }: { exam: OralExam }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [recording, setRecording] = useState(false);
  const [answered, setAnswered] = useState(0);
  const historyRef = useRef<HTMLOListElement>(null);
  const { secondsLeft, expired, reset } = useCountdown(
    exam.durationMinutes * 60,
    phase === "active",
  );

  const active = phase === "active" && !expired;
  const ended = phase === "ended" || (phase === "active" && expired);
  const currentTurn = exam.turns[answered];
  const history = exam.turns.slice(0, answered);

  useEffect(() => {
    const list = historyRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [answered]);

  function start() {
    reset();
    setAnswered(0);
    setRecording(false);
    setPhase("active");
  }

  function end() {
    setRecording(false);
    setPhase("ended");
  }

  function toggleRecording() {
    if (!recording) {
      setRecording(true);
      return;
    }
    setRecording(false);
    setAnswered(answered + 1);
    if (answered + 1 >= exam.turns.length) setPhase("ended");
  }

  return (
    <div className="space-y-4">
      <Notice variant="disconnected">
        זו הדגמה של מהלך הבחינה. המיקרופון כבוי, שום קול לא נקלט, התשובות שמופיעות נכתבו מראש,
        והבחינה לא נשמרת.
      </Notice>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-5">
        <Card className="flex flex-col">
          <div className="flex min-h-18 items-center justify-between gap-3 border-b px-5 py-3 sm:px-6">
            <span
              role="timer"
              aria-label="הזמן שנותר"
              className={cn(
                "inline-flex items-center gap-2 text-lg font-semibold tabular-nums",
                active && secondsLeft <= 60 && "text-destructive",
              )}
            >
              <Clock className="size-5 text-muted-foreground" aria-hidden />
              {formatClock(secondsLeft)}
            </span>
            {active ? (
              <Button variant="destructive" size="sm" onClick={end}>
                <PhoneOff aria-hidden />
                סיום הבחינה
              </Button>
            ) : (
              <span className="text-sm text-muted-foreground">
                {ended ? "הבחינה הסתיימה" : countLabel(exam.turns.length, "שאלה אחת", "שאלות")}
              </span>
            )}
          </div>

          <div className="flex flex-1 flex-col items-center justify-center px-5 py-6 text-center sm:px-10 sm:py-10">
            <ExaminerAvatar active={active && !recording} />
            <div
              className={cn("mt-6 flex flex-col items-center justify-center", active && "min-h-36")}
              aria-live="polite"
            >
              {phase === "idle" && (
                <>
                  <h2 className="text-2xl font-bold">מוכנים להתחיל?</h2>
                  <p className="mt-2 max-w-[42ch] leading-relaxed text-muted-foreground">
                    הבוחן שואל, עונים בקול, ואז עוברים לשאלה הבאה. השעון מתחיל לרוץ בלחיצה על
                    הכפתור.
                  </p>
                </>
              )}
              {active && currentTurn && (
                <>
                  <p className="text-sm text-muted-foreground">
                    שאלה {answered + 1} מתוך {exam.turns.length}
                  </p>
                  <h2 className="mt-2 max-w-[34ch] text-xl leading-relaxed font-semibold sm:text-2xl sm:leading-relaxed">
                    {currentTurn.question}
                  </h2>
                </>
              )}
              {ended && (
                <>
                  <h2 className="text-2xl font-bold">{expired ? "הזמן נגמר" : "הבחינה הסתיימה"}</h2>
                  <p className="mt-2 max-w-[42ch] leading-relaxed text-muted-foreground">
                    {`${answered} מתוך ${exam.turns.length} שאלות הוצגו עם תשובה. ציון ומשוב יופיעו כאן כשהבוחן יחובר.`}
                  </p>
                </>
              )}
            </div>

            <div
              className={cn("mt-6 flex flex-col items-center justify-end", active && "min-h-36")}
            >
              {active ? (
                <>
                  <button
                    type="button"
                    onClick={toggleRecording}
                    aria-pressed={recording}
                    aria-label={recording ? "סיום התשובה (הדגמה)" : "התחלת תשובה (הדגמה)"}
                    className={cn(
                      "relative grid size-20 place-items-center rounded-full text-white transition-[background-color,transform] duration-200 active:scale-95",
                      recording ? "bg-destructive" : "bg-ai hover:bg-ai-hover",
                    )}
                  >
                    {recording && (
                      <span
                        aria-hidden
                        className="absolute -inset-2.5 animate-pulse rounded-full bg-destructive/20"
                      />
                    )}
                    {recording ? (
                      <Square className="relative size-7 fill-current" aria-hidden />
                    ) : (
                      <Mic className="relative size-8" aria-hidden />
                    )}
                  </button>
                  <p className="mt-4 flex items-center gap-2 text-sm font-medium" role="status">
                    {recording ? (
                      <>
                        <span className="size-2 rounded-full bg-destructive" aria-hidden />
                        הדגמת הקלטה, לחיצה מסיימת את התשובה
                      </>
                    ) : (
                      <>
                        <MicOff className="size-4 text-muted-foreground" aria-hidden />
                        לא מקליט, לחיצה מתחילה תשובה
                      </>
                    )}
                  </p>
                </>
              ) : (
                <Button variant="ai" size="lg" onClick={start}>
                  {ended ? (
                    <RotateCcw aria-hidden />
                  ) : (
                    <Play className="fill-current" aria-hidden />
                  )}
                  {ended ? "בחינה חדשה" : "התחלת הבחינה"}
                </Button>
              )}
            </div>
          </div>
        </Card>

        <Card className="flex max-h-140 min-h-72 flex-col lg:max-h-none">
          <div className="flex min-h-18 items-center justify-between border-b px-5 py-3">
            <h2 className="font-semibold">מהלך השיחה</h2>
            <Badge variant="warning">תשובות לדוגמה</Badge>
          </div>
          {history.length === 0 ? (
            <p className="m-auto max-w-[28ch] px-5 py-10 text-center text-sm leading-relaxed text-muted-foreground">
              השאלות והתשובות יופיעו כאן אחרי התשובה הראשונה.
            </p>
          ) : (
            <ol ref={historyRef} className="flex-1 space-y-5 overflow-y-auto p-5 lg:max-h-128">
              {history.map((turn) => (
                <li key={turn.id} className="animate-in space-y-2 duration-300 fade-in-0">
                  <div className="rounded-lg bg-ai-soft p-3.5">
                    <p className="text-xs font-semibold text-ai">הבוחן</p>
                    <p className="mt-1 text-[0.9375rem] leading-relaxed">{turn.question}</p>
                  </div>
                  <div className="rounded-lg bg-secondary p-3.5">
                    <p className="text-xs font-semibold text-muted-foreground">תשובה לדוגמה</p>
                    <p className="mt-1 text-[0.9375rem] leading-relaxed">{turn.sampleAnswer}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}
