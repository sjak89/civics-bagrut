"use client";

import NextLink from "next/link";
import * as React from "react";

/**
 * How the screen changes: a step inwards, the way back, or a jump to another part of the app.
 * The movements themselves are in globals.css.
 */
export type Move = "go-in" | "go-back" | "go-tab" | "none";

/**
 * The link of the app. Use it and not the one of Next.js, so that every change of screen moves.
 * The menus lead to the same few pages all day, so those are loaded whole before they are opened.
 * Any other page starts to load when a finger or the mouse reaches its link, and not at the click.
 */
export default function Link({
  move = "go-in",
  prefetch,
  onPointerEnter,
  onPointerDown,
  onFocus,
  ...props
}: React.ComponentProps<typeof NextLink> & { move?: Move }) {
  const [wanted, setWanted] = React.useState(false);
  const want = () => setWanted(true);
  return (
    <NextLink
      prefetch={prefetch ?? (move === "go-tab" || wanted ? true : undefined)}
      transitionTypes={move === "none" ? undefined : [move]}
      onPointerEnter={(event) => {
        want();
        onPointerEnter?.(event);
      }}
      onPointerDown={(event) => {
        want();
        onPointerDown?.(event);
      }}
      onFocus={(event) => {
        want();
        onFocus?.(event);
      }}
      {...props}
    />
  );
}
