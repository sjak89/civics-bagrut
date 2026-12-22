"use client";

import { Direction } from "radix-ui";
import * as React from "react";

import { usePreferences } from "@/lib/preferences";

export function Providers({ children }: { children: React.ReactNode }) {
  const { textSize, reduceMotion } = usePreferences();

  React.useEffect(() => {
    document.documentElement.dataset.textSize = textSize;
    document.documentElement.dataset.reduceMotion = String(reduceMotion);
  }, [textSize, reduceMotion]);

  return <Direction.Provider dir="rtl">{children}</Direction.Provider>;
}
