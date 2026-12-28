import { describe, expect, it } from "vitest";

import { chapterProgress, leftOfChapter } from "@/lib/progress";
import type { Chapter } from "@/types/domain";

const left = (...done: boolean[]) =>
  leftOfChapter(
    chapterProgress({ lessons: done.map((completed) => ({ completed })) } as unknown as Chapter),
  );

describe("leftOfChapter", () => {
  it("says how much is left, and adds up with what is done", () => {
    expect(left(false, false)).toBeNull();
    expect(left(true, false)).toBe("נשארו עוד 50%");
    expect(left(true, false, false)).toBe("נשארו עוד 67%");
    expect(left(true, true)).toBe("סיימת את כל הפרק");
    expect(left()).toBeNull();
  });
});
