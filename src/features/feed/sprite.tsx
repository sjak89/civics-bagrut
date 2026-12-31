"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

import { holdArt, sheetOf } from "./art";

/** Frames for a second. A figure that listens moves slowly, so its frames melt into each other. */
const OBJECT_FPS = 11;
const IDLE_FPS = 4.5;
const TALK_FPS = 13;
/** The sheet of a figure begins with these frames of listening. */
const IDLE_FRAMES = 8;

/** Moving pictures stand still together when this is false for them. */
export const Moves = React.createContext(true);

/** Whether someone asked for less motion, in the settings of the app or of the device. */
function wantsStill() {
  return (
    document.documentElement.dataset.reduceMotion === "true" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** One moving picture that was made in Blender. */
export function Sprite({
  name,
  talks,
  className,
  style,
}: {
  /** The name of a sheet, such as "obj/scales" or "char/judge-calm". */
  name: string;
  /** For a figure: whether it is speaking now. */
  talks?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const moves = React.useContext(Moves);
  const isFigure = name.startsWith("char/");
  const sheet = sheetOf(name);
  const state = React.useRef({ at: 0, talks: false });

  React.useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const art = holdArt(name);
    const { w, h, n, cols } = sheetOf(name);
    let frame = 0;
    let last = 0;
    let shown = -1;
    let gone = false;

    const put = (index: number, alpha: number) => {
      const picture = art.picture;
      if (!picture) return;
      context.globalAlpha = alpha;
      context.drawImage(
        picture,
        (index % cols) * w,
        Math.floor(index / cols) * h,
        w,
        h,
        0,
        0,
        w,
        h,
      );
    };

    const draw = () => {
      if (!art.picture) return;
      const now = state.current;
      if (isFigure && !talks) {
        const at = (now.at * IDLE_FPS) % IDLE_FRAMES;
        const index = Math.floor(at);
        // Twenty steps for a second are enough for breathing.
        const step = Math.floor(at * 4);
        if (step === shown) return;
        shown = step;
        context.clearRect(0, 0, w, h);
        put(index, 1);
        put((index + 1) % IDLE_FRAMES, at - index);
      } else {
        const from = isFigure ? IDLE_FRAMES : 0;
        const count = n - from;
        const index = from + (Math.floor(now.at * (isFigure ? TALK_FPS : OBJECT_FPS)) % count);
        if (index === shown) return;
        shown = index;
        context.clearRect(0, 0, w, h);
        put(index, 1);
      }
    };

    const tick = (time: number) => {
      if (last) state.current.at += Math.min((time - last) / 1000, 0.1);
      last = time;
      draw();
      frame = requestAnimationFrame(tick);
    };

    art.ready
      .then(() => {
        if (gone) return;
        draw();
        // A figure still speaks for someone who asked for less motion. Things don't turn.
        if (moves && n > 1 && (isFigure || !wantsStill())) frame = requestAnimationFrame(tick);
      })
      .catch(() => {});
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      art.letGo();
    };
  }, [name, talks, moves, isFigure]);

  return (
    <canvas
      ref={canvas}
      width={sheet.w}
      height={sheet.h}
      aria-hidden
      className={cn("block", className)}
      style={{ aspectRatio: `${sheet.w} / ${sheet.h}`, ...style }}
    />
  );
}
