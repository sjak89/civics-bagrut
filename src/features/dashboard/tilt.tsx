"use client";

import * as React from "react";

const MOST = 5;

/** Turns a little towards the mouse. A finger scrolls the page instead, so it does nothing there. */
export function Tilt({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);

  function turn(event: React.PointerEvent) {
    const card = ref.current;
    if (!card || event.pointerType !== "mouse") return;
    const box = card.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    card.style.transform = `perspective(70rem) rotateX(${-y * MOST}deg) rotateY(${x * MOST}deg)`;
  }

  return (
    <div
      ref={ref}
      onPointerMove={turn}
      onPointerLeave={() => ref.current?.style.removeProperty("transform")}
      className="transition-transform duration-500 ease-out-soft in-data-[reduce-motion=true]:transform-none! motion-reduce:transform-none!"
    >
      {children}
    </div>
  );
}
