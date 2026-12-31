"use client";

import type { GameProps } from "./list";

export default function Stub({ run }: GameProps) {
  return <button onClick={() => run.over()}>stub</button>;
}
