"use client";

import { LoaderCircle, Square, Volume2 } from "lucide-react";
import * as React from "react";

import { sentences } from "@/features/learn/live/scenes";

import { fallbackVoice, LiveVoice, wakeDeviceVoice, type Voice } from "./voices";

/** Long answers are sent in pieces, so that the voice starts soon. */
const PIECE_LENGTH = 400;

/** What is said aloud: without tables' lines, list marks and source numbers. */
export function toSpeech(text: string) {
  return text
    .replace(/\[\d+(?:\s*,\s*\d+)*\]/g, "")
    .replace(/^[\s|:-]+$/gm, "")
    .replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/gm, "")
    .replace(/^[ \t]*\|[ \t]*|[ \t]*\|[ \t]*$/gm, "")
    .replace(/\s*\|\s*/g, ", ")
    .replace(/[*_#`]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** Lets the teacher read an answer aloud. */
export function ReadAloud({ text }: { text: string }) {
  const [phase, setPhase] = React.useState<"idle" | "loading" | "speaking" | "off">("idle");
  const voice = React.useRef<Voice | null>(null);
  const stop = () => {
    voice.current?.close();
    voice.current = null;
  };
  React.useEffect(() => stop, []);

  async function read() {
    wakeDeviceVoice();
    setPhase("loading");
    const pieces = sentences(toSpeech(text), PIECE_LENGTH);
    let mine: Voice | null = LiveVoice.start(null, () => {
      stop();
      setPhase("idle");
    });
    voice.current = mine;
    for (let index = 0; index < pieces.length;) {
      if (!mine) {
        mine = fallbackVoice();
        voice.current = mine;
        if (mine.kind === "silent") {
          stop();
          return setPhase("off");
        }
      }
      try {
        const said = mine.speak([pieces[index]], () => setPhase("speaking"));
        mine.prepare(pieces.slice(index + 1, index + 2).map((piece) => [piece]));
        await said;
        index++;
      } catch {
        mine.close();
        if (voice.current !== mine) return;
        mine = null;
        continue;
      }
      if (voice.current !== mine) return;
    }
    stop();
    setPhase("idle");
  }

  if (phase === "off") {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        הקול לא זמין כרגע. אפשר לנסות שוב מאוחר יותר.
      </p>
    );
  }
  const isIdle = phase === "idle";
  return (
    <button
      type="button"
      onClick={() => {
        if (isIdle) return void read();
        stop();
        setPhase("idle");
      }}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-sm font-medium text-ai underline-offset-4 hover:underline"
    >
      {isIdle ? (
        <Volume2 className="size-4" aria-hidden />
      ) : phase === "loading" ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
      ) : (
        <Square className="size-3.5 fill-current" aria-hidden />
      )}
      {isIdle ? "להשמיע לי" : "להפסיק"}
    </button>
  );
}
