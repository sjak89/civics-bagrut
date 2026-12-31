import { describe, expect, it } from "vitest";

import { CLIPS } from "@/features/feed/clips";
import { GAME_IDS } from "@/features/feed/games/list";
import { buildFeed } from "@/features/feed/order";
import { VIDEOS } from "@/features/feed/videos";

const feed = (more: Partial<Parameters<typeof buildFeed>[0]> = {}) =>
  buildFeed({ clips: CLIPS, seen: {}, games: GAME_IDS, videos: VIDEOS, seed: 7, ...more } as never);

describe("the order of the feed", () => {
  it("shows every video once, with every game and every outside video on the way", () => {
    const entries = feed();
    expect(new Set(entries.map((entry) => entry.key)).size).toBe(entries.length);
    const clips = entries.flatMap((entry) => (entry.type === "clip" ? [entry.clip.id] : []));
    expect(clips.toSorted()).toEqual(CLIPS.map((clip) => clip.id).toSorted());
    const games = entries.flatMap((entry) => (entry.type === "game" ? [entry.game] : []));
    expect(new Set(games)).toEqual(new Set(GAME_IDS));
    expect(entries.filter((entry) => entry.type === "video")).toHaveLength(VIDEOS.length);
  });

  it("brings a game after two videos and then after every three", () => {
    const row = feed()
      .filter((entry) => entry.type !== "video")
      .slice(0, 12)
      .map((entry) => entry.type[0])
      .join("");
    expect(row).toBe("ccgcccgcccgc");
  });

  it("asks in a game about the videos that came before it", () => {
    const entries = feed().filter((entry) => entry.type !== "video");
    const at = entries.findIndex((entry) => entry.type === "game");
    const game = entries[at];
    const before = entries.slice(0, at).flatMap((e) => (e.type === "clip" ? e.clip.chapterId : []));
    expect(game.type === "game" && game.chapters.toSorted()).toEqual(
      [...new Set(before)].toSorted(),
    );
  });

  it("starts with the video of a shared link, and leaves what was seen for the end", () => {
    const seen = Object.fromEntries(CLIPS.slice(0, 30).map((clip) => [clip.id, 1]));
    const first = CLIPS[3].id;
    const ids = feed({ seen, first }).flatMap((entry) =>
      entry.type === "clip" ? [entry.clip.id] : [],
    );
    expect(ids[0]).toBe(first);
    expect(ids.slice(1, CLIPS.length - 29).some((id) => id in seen)).toBe(false);
  });

  it("is the same for the same day and another for the next", () => {
    expect(feed()).toEqual(feed());
    expect(feed()).not.toEqual(feed({ seed: 8 }));
  });
});
