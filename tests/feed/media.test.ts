import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { sheetOf } from "@/features/feed/art";
import { phrasesOf } from "@/features/feed/captions";
import { CHAPTERS } from "@/features/feed/chapters";
import { CLIPS } from "@/features/feed/clips";
import { GAMES } from "@/features/feed/games/list";
import { artOf, backOf, scenesOf, withoutPoints } from "@/features/feed/scenes";
import { timingOf } from "@/features/feed/sound";

const isThere = (file: string) =>
  existsSync(path.resolve(import.meta.dirname, "../../public/feed-media", file));

function expectArt(name: string) {
  expect(isThere(`${name}.webp`), `${name}.webp`).toBe(true);
  const { w, h, n } = sheetOf(name);
  expect(Math.min(w, h, n), name).toBeGreaterThan(0);
}

describe("the pictures and the sound of the feed", () => {
  it.each(CLIPS)("$id has all that it shows and says", (clip) => {
    const chapters = CHAPTERS.map(([id]) => id);
    expect(chapters).toContain(clip.chapterId);
    const scenes = scenesOf(clip);
    // Every sentence is in one scene, in its order.
    expect(scenes.flatMap((scene) => scene.shots as unknown[])).toEqual(clip.shots);
    for (const scene of scenes) {
      artOf(scene).forEach(expectArt);
      expectArt(`back/${backOf(scene, clip)}`);
    }

    expect(isThere(`sound/${clip.id}.m4a`)).toBe(true);
    const timing = timingOf(clip.id)!;
    expect(timing.end).toBeGreaterThan(26_000);
    expect(timing.end).toBeLessThan(41_000);
    expect(timing.at).toHaveLength(clip.shots.length);
    expect(timing.at).toEqual(timing.at.toSorted((a, b) => a - b));
    clip.shots.forEach((shot, index) => {
      expect(timing.words[index]).toHaveLength(withoutPoints(shot.say).split(/\s+/).length);
    });
  });

  it.each(CLIPS)("$id has captions that are read at a glance", (clip) => {
    const phrases = phrasesOf(clip, timingOf(clip.id)!);
    const text = phrases.flatMap((phrase) => phrase.words.map((word) => word.text)).join(" ");
    expect(text).toBe(clip.shots.map((shot) => withoutPoints(shot.say)).join(" "));
    for (const phrase of phrases)
      expect(phrase.words.map((word) => word.text).join(" ").length).toBeLessThanOrEqual(42);
    const times = phrases.flatMap((phrase) => phrase.words.map((word) => word.at));
    expect(times).toEqual(times.toSorted((a, b) => a - b));
  });

  it("has the pictures of the games", () => {
    for (const game of Object.values(GAMES)) {
      expectArt(game.art);
      expectArt(`back/${game.back}`);
    }
  });
});
