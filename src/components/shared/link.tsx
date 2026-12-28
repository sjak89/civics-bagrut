import NextLink from "next/link";
import * as React from "react";

/**
 * How the screen changes: a step inwards, the way back, or a jump to another part of the app.
 * The movements themselves are in globals.css.
 */
export type Move = "go-in" | "go-back" | "go-tab" | "none";

/** The link of the app. Use it and not the one of Next.js, so that every change of screen moves. */
export default function Link({
  move = "go-in",
  ...props
}: React.ComponentProps<typeof NextLink> & { move?: Move }) {
  return <NextLink transitionTypes={move === "none" ? undefined : [move]} {...props} />;
}
