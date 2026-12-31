import {
  ICONS,
  LOOKS,
  MOODS,
  PLACES,
  type Look as FilmLook,
  type Mood,
  type Place,
  type SceneIcon,
} from "@/features/learn/live/scenes";

import { GOVERNMENT_CLIPS } from "./content/government";
import { RIGHTS_CLIPS } from "./content/rights";
import { SOCIETY_CLIPS } from "./content/society";
import { STATE_CLIPS } from "./content/state";

/** What the feed draws besides the things that a lesson film can show. */
export const FEED_ICONS = [...ICONS, "phone", "music", "david"] as const;
export type FeedIcon = SceneIcon | "phone" | "music" | "david";

/** The feed has a few figures of its own, for stories in which the film's look would be wrong. */
const FEED_LOOKS = [...LOOKS, "teacher", "grandma", "ladyjudge", "ladyminister"] as const;
export type Look = FilmLook | "teacher" | "grandma" | "ladyjudge" | "ladyminister";

/** One spoken sentence or two, and what is on the screen while they are heard. */
export type Shot = { say: string } & (
  | { kind: "hook"; icon: FeedIcon; text: string }
  | { kind: "number"; number: string; text: string }
  | { kind: "item"; icon: FeedIcon; text: string; detail: string }
  | { kind: "term"; icon: FeedIcon; text: string; detail: string }
  | { kind: "actor"; look: Look; mood: Mood; place: Place; text: string }
  | { kind: "pair"; looks: [Look, Look]; active: 0 | 1; place: Place; text: string }
  | { kind: "side"; names: [string, string]; side: 0 | 1; text: string }
  | { kind: "wrong"; text: string }
  | { kind: "right"; text: string }
  | { kind: "tip"; text: string }
);

export interface Clip {
  id: string;
  lessonId: string;
  chapterId: string;
  title: string;
  shots: Shot[];
}

function oneOf<T extends string>(list: readonly T[], value: string | undefined, line: string): T {
  const found = list.find((item) => item === value);
  if (!found) throw new Error(`"${value}" is not known: ${line}`);
  return found;
}

/**
 * The scripts are plain text, one shot on each line: what is shown, then ">", then what is said.
 * See the files in `content` for examples of every kind.
 */
export function parseClips(source: string): Clip[] {
  const clips: Clip[] = [];
  let names: [string, string] | null = null;
  for (const raw of source.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const cut = line.indexOf(" ");
    const sign = line.slice(0, cut);
    const rest = line.slice(cut + 1);
    if (sign === "#") {
      const [id = "", title = ""] = rest.split("|").map((part) => part.trim());
      const lessonId = id.slice(0, -1);
      clips.push({ id, lessonId, chapterId: lessonId.replace(/-\d+$/, ""), title, shots: [] });
      names = null;
      continue;
    }
    if (sign === "v") {
      const [first = "", second = ""] = rest.split("|").map((part) => part.trim());
      names = [first, second];
      continue;
    }
    const at = rest.lastIndexOf(" > ");
    if (at < 0) throw new Error(`Nothing is said here: ${line}`);
    const say = rest.slice(at + 3).trim();
    const [head = "", text = "", detail = ""] = rest
      .slice(0, at)
      .split("|")
      .map((part) => part.trim());
    clips.at(-1)!.shots.push({ say, ...shotOf(sign, head, text, detail, names, line) });
  }
  return clips;
}

type WithoutSpeech<T> = T extends unknown ? Omit<T, "say"> : never;

function shotOf(
  sign: string,
  head: string,
  text: string,
  detail: string,
  names: [string, string] | null,
  line: string,
): WithoutSpeech<Shot> {
  switch (sign) {
    case "h":
      return { kind: "hook", icon: oneOf(FEED_ICONS, head, line), text };
    case "n":
      return { kind: "number", number: head, text };
    case "l":
      return { kind: "item", icon: oneOf(FEED_ICONS, head, line), text, detail };
    case "w":
      return { kind: "term", icon: oneOf(FEED_ICONS, head, line), text, detail };
    case "c": {
      const [look, mood, place] = head.split(" ");
      return {
        kind: "actor",
        look: oneOf(FEED_LOOKS, look, line),
        mood: oneOf(MOODS, mood, line),
        place: oneOf(PLACES, place, line),
        text,
      };
    }
    case "d": {
      const [first, second, active, place] = head.split(" ");
      return {
        kind: "pair",
        looks: [oneOf(FEED_LOOKS, first, line), oneOf(FEED_LOOKS, second, line)],
        active: active === "2" ? 1 : 0,
        place: oneOf(PLACES, place, line),
        text,
      };
    }
    case "a":
    case "b":
      if (!names) throw new Error(`No comparison is open: ${line}`);
      return { kind: "side", names, side: sign === "a" ? 0 : 1, text: head };
    case "x":
      return { kind: "wrong", text: head };
    case "y":
      return { kind: "right", text: head };
    case "t":
      return { kind: "tip", text: head };
    default:
      throw new Error(`"${sign}" is not a kind of shot: ${line}`);
  }
}

export const CLIPS: Clip[] = [STATE_CLIPS, SOCIETY_CLIPS, RIGHTS_CLIPS, GOVERNMENT_CLIPS].flatMap(
  parseClips,
);
