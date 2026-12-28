import { afterEach, expect, it, vi } from "vitest";

import { placeInLesson } from "@/features/learn/live/films";
import type { LessonDetails } from "@/types/domain";

afterEach(() => vi.unstubAllGlobals());

it("remembers where each student stopped, and not where the one before did", () => {
  const film = JSON.stringify({ writtenAt: "today", parts: [], place: 7 });
  const stored: Record<string, string> = {
    "live-lesson:v7:noa:democracy-1": film,
    "live-lesson:v6:democracy-1": film,
  };
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored[key] ?? null });
  const lessonOf = (studentId: string) =>
    ({ studentId, writtenAt: "today", lesson: { id: "democracy-1" } }) as LessonDetails;
  expect(placeInLesson(lessonOf("noa"))).toBe(7);
  expect(placeInLesson(lessonOf("dan"))).toBe(0);
});
