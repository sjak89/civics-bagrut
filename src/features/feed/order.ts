import type { Clip } from "./clips";

/** A row of numbers that looks random and is the same for the same seed. */
export function dice(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Neighbours are of different chapters where it is possible, so the feed keeps changing. */
export function mixed(clips: Clip[], random: () => number) {
  const left = shuffled(clips, random);
  const result: Clip[] = [];
  while (left.length > 0) {
    const last = result.at(-1)?.chapterId;
    const at = left.findIndex((clip) => clip.chapterId !== last);
    result.push(...left.splice(Math.max(at, 0), 1));
  }
  return result;
}

export type Entry<Video = unknown> =
  | { type: "clip"; key: string; clip: Clip }
  | { type: "game"; key: string; game: string; chapters: string[] }
  | { type: "video"; key: string; video: Video };

/** A game comes after two videos, and then after every three. */
const FIRST_GAME = 2;
const GAME_EVERY = 3;
const VIDEO_EVERY = 8;

export function buildFeed<Video extends { id: string; chapterId: string }>({
  clips,
  seen,
  games,
  videos,
  seed,
  first,
}: {
  clips: Clip[];
  seen: Record<string, number>;
  games: readonly string[];
  videos: readonly Video[];
  seed: number;
  /** The clip that a shared link leads to. */
  first?: string;
}): Entry<Video>[] {
  const random = dice(seed);
  const opened = clips.find((clip) => clip.id === first);
  const others = clips.filter((clip) => clip !== opened);
  // What was not watched yet comes first, then what was watched least.
  const rounds = [...new Set(others.map((clip) => seen[clip.id] ?? 0))].sort((a, b) => a - b);
  const ordered = [
    ...(opened ? [opened] : []),
    ...rounds.flatMap((round) =>
      mixed(
        others.filter((clip) => (seen[clip.id] ?? 0) === round),
        random,
      ),
    ),
  ];
  const deck = games.length > 0 ? shuffled(games, random) : [];
  const outside = shuffled(videos, random);
  const entries: Entry<Video>[] = [];
  let played = 0;
  let watched = 0;
  ordered.forEach((clip, index) => {
    entries.push({ type: "clip", key: clip.id, clip });
    const count = index + 1;
    if (deck.length > 0 && count >= FIRST_GAME && (count - FIRST_GAME) % GAME_EVERY === 0) {
      const chapters = [
        ...new Set(ordered.slice(Math.max(0, count - 3), count).map((c) => c.chapterId)),
      ];
      entries.push({
        type: "game",
        key: `game-${played}`,
        game: deck[played % deck.length],
        chapters,
      });
      played++;
    } else if (count % VIDEO_EVERY === VIDEO_EVERY - 1 && watched < outside.length) {
      const video = outside[watched++];
      entries.push({ type: "video", key: `video-${video.id}`, video });
    }
  });
  return entries;
}
