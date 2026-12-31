import { describe, expect, it } from "vitest";

import { CLIPS } from "@/features/feed/clips";

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe("the scripts of the feed", () => {
  it("has more than a hundred videos, each with an id of its own", () => {
    expect(CLIPS.length).toBeGreaterThanOrEqual(100);
    expect(new Set(CLIPS.map((clip) => clip.id)).size).toBe(CLIPS.length);
    expect(new Set(CLIPS.map((clip) => clip.title)).size).toBe(CLIPS.length);
  });

  it.each(CLIPS)("$id is short and complete", ({ shots, title }) => {
    expect(title.length).toBeLessThanOrEqual(48);
    expect(shots[0].kind).toBe("hook");
    expect(shots.length).toBeGreaterThanOrEqual(5);
    expect(shots.length).toBeLessThanOrEqual(10);
    const spoken = shots.reduce((sum, shot) => sum + words(shot.say), 0);
    expect(spoken).toBeGreaterThanOrEqual(45);
    expect(spoken).toBeLessThanOrEqual(105);
    for (const shot of shots) expect(shot.say).not.toMatch(/[|>#]/);
  });
});
