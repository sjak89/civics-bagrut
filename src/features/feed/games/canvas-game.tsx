"use client";

import * as React from "react";

import { movesLess } from "@/lib/motion";

import { type Game, Kit, loadPictures, type Way } from "./engine";

/** A finger that went this far is a swipe, also before it is lifted. */
const SWIPE = 26;
/** Seconds. A longer frame is played in several steps, so nothing jumps over anything. */
const LONGEST_STEP = 1 / 30;
const LONGEST_FRAME = 0.1;
const SHARPEST = 2.5;
/**
 * A phone that draws fewer frames than this gets a less sharp picture, which is faster. An iPhone
 * that saves its battery draws thirty on purpose.
 */
const TOO_FEW = 27;

const keys: Record<string, Way> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

/** Draws a game on the whole area, and tells it about the finger. */
export function CanvasGame({
  pictures,
  create,
  label,
}: {
  pictures: string[];
  /** Called once, when the pictures are here. */
  create: (kit: Kit) => Game;
  label: string;
}) {
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const [isReady, setReady] = React.useState(false);
  const setup = React.useRef({ pictures, create });

  React.useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext("2d")!;
    let game: Game | null = null;
    let kit: Kit | null = null;
    let frame = 0;
    let last = 0;
    let gone = false;
    let sharpest = SHARPEST;
    /** Seconds of a frame, on average. */
    let pace = 1 / 60;

    const measure = () => {
      if (!kit) return;
      const box = element.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, sharpest);
      element.width = Math.round(box.width * scale);
      element.height = Math.round(box.height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      kit.width = box.width;
      kit.height = box.height;
      kit.floor = box.height - (parseFloat(getComputedStyle(element).scrollPaddingBottom) || 0);
    };
    const top = document.querySelector("[data-game-top]");
    const measureTop = () => {
      if (kit && top) kit.top = top.getBoundingClientRect().bottom;
    };
    const observer = new ResizeObserver(() => {
      measure();
      measureTop();
    });
    observer.observe(element);
    if (top) observer.observe(top);

    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      const seconds = Math.min((time - last) / 1000, LONGEST_FRAME);
      last = time;
      if (!kit || !game || seconds <= 0 || kit.height - kit.top < 60) return;
      pace += (seconds - pace) * 0.04;
      const scale = element.width / kit.width;
      if (pace > 1 / TOO_FEW && scale > 1) {
        sharpest = Math.max(1, scale * 0.75);
        pace = 1 / 60;
        measure();
      }
      for (let left = seconds; left > 0.0001; left -= LONGEST_STEP)
        game.step(Math.min(left, LONGEST_STEP));
      kit.begin(seconds);
      game.draw();
      kit.end(seconds);
    };

    void Promise.all([loadPictures(setup.current.pictures), document.fonts?.ready]).then(
      ([loaded]) => {
        if (gone) return;
        kit = new Kit(context, loaded, movesLess());
        measure();
        measureTop();
        game = setup.current.create(kit);
        setReady(true);
        last = performance.now();
        frame = requestAnimationFrame(tick);
      },
    );

    let from: { x: number; y: number } | null = null;
    const at = (event: PointerEvent): [number, number] => {
      const box = element.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };
    const down = (event: PointerEvent) => {
      element.setPointerCapture(event.pointerId);
      const [x, y] = at(event);
      from = { x, y };
      game?.down?.(x, y);
    };
    const move = (event: PointerEvent) => {
      const [x, y] = at(event);
      if (from && game?.swipe) {
        const [dx, dy] = [x - from.x, y - from.y];
        if (Math.max(Math.abs(dx), Math.abs(dy)) > SWIPE) {
          game.swipe(
            Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up",
          );
          // The same finger can turn again without being lifted.
          from = { x, y };
        }
      }
      if (from) game?.move?.(x, y);
    };
    const up = (event: PointerEvent) => {
      if (!from) return;
      from = null;
      game?.up?.(...at(event));
    };
    const key = (event: KeyboardEvent) => {
      const way = keys[event.key];
      if (way && game?.swipe) {
        event.preventDefault();
        game.swipe(way);
      } else if (event.key === " ") {
        event.preventDefault();
        game?.down?.(element.clientWidth / 2, element.clientHeight / 2);
        game?.up?.(element.clientWidth / 2, element.clientHeight / 2);
      }
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", up);
    window.addEventListener("keydown", key);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", key);
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} role="img" aria-label={label} />
      {!isReady && <span className="game-wait" />}
    </>
  );
}
