import type { Clip, Shot } from "./clips";

type Of<K extends Shot["kind"]> = Extract<Shot, { kind: K }>;

/** Sentences that stand on the screen together, such as the points of one list. */
export type Scene = { from: number } & (
  | { kind: "hook"; shots: [Of<"hook">] }
  | { kind: "numbers"; shots: Of<"number">[] }
  | { kind: "items"; shots: Of<"item">[] }
  | { kind: "term"; shots: [Of<"term">] }
  | { kind: "people"; shots: (Of<"actor"> | Of<"pair">)[] }
  | { kind: "sides"; shots: Of<"side">[] }
  | { kind: "verdict"; shots: (Of<"wrong"> | Of<"right">)[] }
  | { kind: "tip"; shots: [Of<"tip">] }
);

const kindOf = {
  hook: "hook",
  number: "numbers",
  item: "items",
  term: "term",
  actor: "people",
  pair: "people",
  side: "sides",
  wrong: "verdict",
  right: "verdict",
  tip: "tip",
} as const satisfies Record<Shot["kind"], Scene["kind"]>;

/** More than this does not fit one above the other. */
const MOST = { numbers: 5, items: 4, sides: 6, verdict: 2, people: 9 };

function belongs(scene: Scene, shot: Shot) {
  const last: Shot = scene.shots[scene.shots.length - 1];
  if (kindOf[shot.kind] !== scene.kind) return false;
  if (scene.shots.length >= (MOST[scene.kind as keyof typeof MOST] ?? 1)) return false;
  // The same people in the same place go on talking. Anyone else is a new picture.
  if (last.kind === "pair" && shot.kind === "pair")
    return last.place === shot.place && last.looks.join() === shot.looks.join();
  if (last.kind === "actor" && shot.kind === "actor")
    return last.place === shot.place && last.look === shot.look && last.mood === shot.mood;
  if (scene.kind === "people") return false;
  if (last.kind === "side" && shot.kind === "side") return last.names.join() === shot.names.join();
  // A mistake opens a new picture, and its correction joins it.
  if (scene.kind === "verdict") return last.kind === "wrong" && shot.kind === "right";
  return true;
}

export function scenesOf(clip: Clip): Scene[] {
  const scenes: Scene[] = [];
  clip.shots.forEach((shot, index) => {
    const open = scenes.at(-1);
    if (open && belongs(open, shot)) (open.shots as Shot[]).push(shot);
    else scenes.push({ from: index, kind: kindOf[shot.kind], shots: [shot] } as unknown as Scene);
  });
  return scenes;
}

/** The pictures that a scene needs, to have them ready before it begins. */
export function artOf(scene: Scene): string[] {
  switch (scene.kind) {
    case "hook":
    case "term":
      return [`obj/${scene.shots[0].icon}`];
    case "items":
      return scene.shots.length === 1
        ? [`obj/${scene.shots[0].icon}`]
        : scene.shots.map((shot) => `small/${shot.icon}`);
    case "people":
      return [
        ...new Set(
          scene.shots.flatMap((shot) =>
            shot.kind === "pair"
              ? shot.looks.map((look) => `char/${look}-calm`)
              : [`char/${shot.look}-${shot.mood}`],
          ),
        ),
      ];
    case "verdict":
      return scene.shots.map((shot) => (shot.kind === "wrong" ? "obj/no" : "obj/yes"));
    case "tip":
      return ["obj/idea"];
    default:
      return [];
  }
}

export function backOf(scene: Scene, clip: Clip) {
  return scene.kind === "people" ? scene.shots[0].place : clip.chapterId;
}

/** The points over letters are for the voice only. */
export function withoutPoints(text: string) {
  return text.replace(/[\u0591-\u05bd\u05bf-\u05c7]/g, "");
}

/** As it is written on the screen. A word with a hyphen that is too long for its place breaks there. */
export function asSeen(text: string) {
  return withoutPoints(text).replaceAll("־", "־\u200b");
}
