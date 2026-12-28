import type { CSSProperties } from "react";

/** In the order of the curriculum. */
const known = [
  "independence",
  "nation-state",
  "jewish-character",
  "minorities",
  "democracy",
  "human-rights",
  "rule-of-law",
  "defensive-democracy",
  "constitutional",
  "knesset-government",
  "judiciary",
  "elective",
];

/**
 * Every chapter has a colour of its own, and neighbours are far apart on the colour wheel. It
 * depends on the id alone, so that a page that is still loading already has the right colour.
 */
export function chapterHue(id: string) {
  const index = known.indexOf(id);
  const place = index >= 0 ? index : [...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  return { "--hue": (252 + place * 47) % 360 } as CSSProperties;
}
