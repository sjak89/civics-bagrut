"use client";

import { useEffect } from "react";

import { callApi } from "@/lib/api/client";

import { isShown, lessonRoot } from "./open-place";

const SAVE_DELAY_MS = 1500;
/** A paragraph counts as reached when it enters the upper part of the screen. */
const READING_LINE = 0.45;

/** Saves the paragraph the student is reading, a moment after they stop scrolling. */
export function useReadingPosition(lessonId: string) {
  useEffect(() => {
    let timer: number | undefined;
    let saved: string | null = null;

    function save() {
      window.clearTimeout(timer);
      timer = undefined;
      const blocks = [
        ...(lessonRoot(lessonId)?.querySelectorAll<HTMLElement>("[data-block]") ?? []),
      ];
      const line = window.innerHeight * READING_LINE;
      let index = blocks.findLastIndex(
        (block) => isShown(block) && block.getBoundingClientRect().top <= line,
      );
      const { scrollHeight } = document.documentElement;
      // The last paragraphs of a page can never reach the line.
      if (window.scrollY + window.innerHeight >= scrollHeight - 4)
        index = blocks.findLastIndex(isShown);
      const block = blocks[index];
      if (!block || block.id === saved) return;
      saved = block.id;
      const position = Math.round(((index + 1) / blocks.length) * 100);
      // A lost position is replaced by the next one, so failures are not shown.
      void callApi(`/api/lessons/${encodeURIComponent(lessonId)}/position`, {
        method: "PUT",
        body: { position, blockId: block.id },
      });
    }
    function schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(save, SAVE_DELAY_MS);
    }
    function flush() {
      if (timer !== undefined && document.visibilityState === "hidden") save();
    }
    window.addEventListener("scroll", schedule, { passive: true });
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [lessonId]);
}
