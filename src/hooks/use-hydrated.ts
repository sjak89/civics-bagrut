"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False until React controls the page. Keeps forms from submitting without their handler. */
export function useHydrated() {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
