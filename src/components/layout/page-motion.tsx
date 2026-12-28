import * as React from "react";

const moves = { "go-in": "go-in", "go-back": "go-back", "go-tab": "go-tab", default: "none" };

/** Moves the old screen out and the new one in. The menus around it stay where they are. */
export function PageMotion({ children }: { children: React.ReactNode }) {
  return (
    <React.ViewTransition default={moves} enter="none" exit="none">
      {children}
    </React.ViewTransition>
  );
}

/** One thing that is on both screens, such as a chapter: it grows from the one into the other. */
export function Morph({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <React.ViewTransition name={name} share="morph" default="none">
      {children}
    </React.ViewTransition>
  );
}
