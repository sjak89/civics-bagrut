import type { Clip } from "./clips";
import { withoutPoints } from "./scenes";
import type { Timing } from "./sound";

export interface Phrase {
  shot: number;
  /** Milliseconds from the beginning of the clip. */
  from: number;
  words: { text: string; at: number }[];
}

const LONGEST = 34;

/** Cuts what is said into short pieces that are read at a glance. They end where a sentence does. */
export function phrasesOf(clip: Clip, timing: Timing): Phrase[] {
  return clip.shots.flatMap((shot, index) => {
    const words = withoutPoints(shot.say)
      .split(/\s+/)
      .map((text, i) => ({ text, at: timing.at[index] + (timing.words[index]?.[i] ?? 0) }));
    const phrases: Phrase[] = [];
    let open: Phrase["words"] = [];
    const close = () => {
      if (open.length > 0) phrases.push({ shot: index, from: open[0].at, words: open });
      open = [];
    };
    words.forEach((word, i) => {
      const length = open.reduce((sum, item) => sum + item.text.length + 1, 0);
      if (length > 0 && length + word.text.length > LONGEST) close();
      open.push(word);
      const isEnd = /[.!?]$/.test(word.text);
      const isStop = /[,:]$/.test(word.text) && length + word.text.length > LONGEST * 0.45;
      // One short word is not left alone on the screen.
      const left = words.slice(i + 1).reduce((sum, item) => sum + item.text.length + 1, 0);
      if ((isEnd && length + word.text.length > 6) || (isStop && left > 8)) close();
    });
    close();
    return phrases;
  });
}
