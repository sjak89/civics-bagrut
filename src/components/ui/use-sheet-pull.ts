import * as React from "react";

import { animate, coast, FingerSpeed, movesLess, resist, Spring } from "@/lib/motion";

interface Finger {
  id: number;
  x: number;
  y: number;
  /** How low the sheet was when it was caught, also in the middle of its way. */
  from: number;
  pulls: boolean;
  speed: FingerSpeed;
}

/**
 * A finger pulls a bottom sheet down, and the page behind it gets lighter with it. Where the
 * sheet would come to rest at its speed decides if it closes or goes back up.
 */
export function useSheetPull(isSheet: boolean) {
  const sheet = React.useRef<HTMLDivElement>(null);
  const shade = React.useRef<HTMLDivElement>(null);
  const close = React.useRef<HTMLButtonElement>(null);
  const finger = React.useRef<Finger | null>(null);
  const stopFrames = React.useRef<(() => void) | null>(null);
  /** The browser also sends a click at the end of a pull. It is not a tap. */
  const ignoreClick = React.useRef(false);

  React.useEffect(() => () => stopFrames.current?.(), []);

  function draw(low: number) {
    if (!sheet.current) return;
    sheet.current.style.transform = low === 0 ? "" : `translateY(${low}px)`;
    if (!shade.current) return;
    shade.current.style.opacity =
      low <= 0 ? "" : String(Math.max(0, 1 - low / sheet.current.offsetHeight));
  }

  function goBack(low: number, speed: number) {
    if (movesLess()) return draw(0);
    const place = new Spring(low);
    place.speed = speed;
    stopFrames.current = animate(
      (seconds) => place.step(0, 0.3, 0.86, seconds),
      () => {
        const isDone = place.isAt(0, 0.3);
        // Above its place the sheet would show a gap under it.
        draw(isDone ? 0 : Math.max(place.value, 0));
        return !isDone;
      },
    );
  }

  if (!isSheet) return { sheet: undefined, shade: undefined, close: undefined, handlers: {} };
  return {
    sheet,
    shade,
    close,
    handlers: {
      onPointerDown(event: React.PointerEvent) {
        ignoreClick.current = false;
        const element = sheet.current;
        if (!element?.contains(event.target as Node) || finger.current) return;
        if (event.button !== 0 || element.dataset.state !== "open") return;
        // A long list scrolls under the finger, so only the top of its sheet pulls.
        const isTop = event.clientY - element.getBoundingClientRect().top < 64;
        const isScrolled = (element.querySelector("[data-scroller]")?.scrollTop ?? 0) > 0;
        if (!isTop || isScrolled) return;
        stopFrames.current?.();
        const from = new DOMMatrix(getComputedStyle(element).transform).m42;
        element.style.animation = "none";
        draw(from);
        const speed = new FingerSpeed();
        speed.add(event.clientY, event.timeStamp);
        finger.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          from,
          pulls: false,
          speed,
        };
      },
      onPointerMove(event: React.PointerEvent) {
        const down = finger.current;
        if (down?.id !== event.pointerId) return;
        down.speed.add(event.clientY, event.timeStamp);
        const moved = event.clientY - down.y;
        if (!down.pulls && Math.abs(moved) < 6) return;
        if (!down.pulls) {
          down.pulls = true;
          sheet.current?.setPointerCapture(event.pointerId);
        }
        const low = down.from + moved;
        draw(low < 0 ? resist(low, 60) : low);
      },
      onPointerUp: (event: React.PointerEvent) => letGo(event, false),
      onPointerCancel: (event: React.PointerEvent) => letGo(event, true),
      onClickCapture(event: React.MouseEvent) {
        if (!ignoreClick.current || event.detail === 0) return;
        ignoreClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };

  function letGo(event: React.PointerEvent, isCancelled: boolean) {
    const down = finger.current;
    const element = sheet.current;
    if (down?.id !== event.pointerId || !element) return;
    finger.current = null;
    ignoreClick.current = down.pulls;
    const speed = down.pulls ? down.speed.get(event.timeStamp) : 0;
    const low = down.from + (down.pulls ? event.clientY - down.y : 0);
    const height = element.offsetHeight;
    if (isCancelled || low + coast(speed) < height / 2) {
      return goBack(low < 0 ? resist(low, 60) : low, speed);
    }
    // The closing animation starts from here, and takes as long as the rest of the way does.
    const seconds = Math.min(Math.max((height - low) / Math.max(speed, 900), 0.12), 0.3);
    for (const part of [element, shade.current]) {
      if (!part) continue;
      part.style.animation = "";
      part.style.animationDuration = `${seconds}s`;
      part.style.animationFillMode = "forwards";
    }
    close.current?.click();
  }
}
