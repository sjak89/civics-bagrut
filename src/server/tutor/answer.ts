import "server-only";

import { cleanText, countLetters, numbersIn, quoteCoverage } from "@/server/ingestion/text";
import { FOREIGN_LETTER, sharesWords } from "@/server/lessons/write";
import type { TutorPart, TutorPartKind } from "@/types/domain";

import type { MaterialItem } from "./search";

/** What the model writes on a line of its own before each part of an answer. */
export const PART_MARKS: Record<TutorPartKind, string> = {
  source: "@חומר",
  extra: "@תוספת",
  missing: "@חסר",
  talk: "@שיחה",
  hint: "@רמז",
  question: "@שאלה",
};
export const TITLE_MARK = "@כותרת";

const KIND_OF = new Map(
  Object.entries(PART_MARKS).map(([kind, mark]) => [mark, kind as TutorPartKind]),
);

const CITATION = /\s*\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g;
/** The end of a sentence, together with the source numbers that follow it. */
const SENTENCE_END = /[.!?]["״”)]*(?:\s*\[[\d\s,–-]+\])*[.]?[^\S\n]+(?=[^\s[])/g;
const LIST_MARK = /^\s*(?:[-*•]|\d{1,2}[.)])\s+/;
const PAGE_MENTION = /(?:^|[\s(])[בלמ]?(?:עמוד(?:ים)?|עמ['׳]|שקף)\s*\d/;
const QUOTATION = /["“״]([^"“”״\n]{12,}?)["”״](?![א-ת])/g;
const MIN_QUOTE_COVERAGE = 0.8;
const MAX_TALK_LETTERS = 180;
const MAX_TITLE_LETTERS = 45;

export type AnswerEvent =
  | { type: "part"; kind: TutorPartKind }
  | { type: "text"; text: string }
  /** `number` is new in this answer and stands for this item of the material. */
  | { type: "source"; number: number; item: MaterialItem };

/**
 * Turns the text that the model streams into the parts of an answer. Every sentence is
 * checked before the student sees it, so nothing has to be taken back later:
 * - a source number counts only when that source exists and shares words with the sentence
 * - a sentence with a number, a date or a page that is not in the material is left out
 * - words are shown as a quotation only when they appear in the material
 */
export class AnswerReader {
  title: string | null = null;
  readonly parts: TutorPart[] = [];
  readonly cited: { number: number; item: MaterialItem }[] = [];
  /** How many sentences did not pass the checks. */
  dropped = 0;

  private buffer = "";
  private kind: TutorPartKind | null = null;
  private lineStart = true;
  /** Whether the current part already has text. */
  private opened = false;
  /** Whether the question that ends an answer was reached. */
  private isOver = false;
  private readonly known: Set<string>;
  private readonly wording: string;

  constructor(
    private readonly items: MaterialItem[],
    /** What was already said in the conversation. Numbers and words from there are fine too. */
    conversation: string,
    /**
     * Whether the student is being tested. Otherwise only a hint may end with a question: one
     * that nobody asked for would turn the next message into an answer to it.
     */
    private readonly isExercise = false,
  ) {
    this.wording = [
      ...items.flatMap((item) => [item.text, ...item.quotes]),
      conversation.replace(CITATION, ""),
    ].join("\n");
    this.known = new Set(numbersIn(this.wording));
  }

  read(words: string): AnswerEvent[] {
    this.buffer += words;
    const events: AnswerEvent[] = [];
    for (;;) {
      const line = this.buffer.indexOf("\n");
      // A mark or a table row has a meaning only as a whole line.
      const whole = this.lineStart && /^\s*[@|]/.test(this.buffer);
      SENTENCE_END.lastIndex = 0;
      const sentence = whole ? null : SENTENCE_END.exec(this.buffer);
      const end = sentence ? sentence.index + sentence[0].length : -1;
      // "1. " at the start of a line is a list number and not a sentence.
      if (sentence && (line < 0 || end <= line) && !LIST_MARK.test(this.buffer.slice(0, end))) {
        events.push(...this.take(this.buffer.slice(0, end), false));
        this.buffer = this.buffer.slice(end);
      } else if (sentence && (line < 0 || end <= line)) {
        const next = SENTENCE_END.exec(this.buffer);
        const nextEnd = next ? next.index + next[0].length : -1;
        if (next && (line < 0 || nextEnd <= line)) {
          events.push(...this.take(this.buffer.slice(0, nextEnd), false));
          this.buffer = this.buffer.slice(nextEnd);
        } else if (line >= 0) {
          events.push(...this.takeLine(line));
        } else break;
      } else if (line >= 0) {
        events.push(...this.takeLine(line));
      } else break;
    }
    return events;
  }

  /** The rest of the answer. When it was stopped in the middle, half a sentence is left out. */
  end({ stopped = false } = {}): AnswerEvent[] {
    const events = this.buffer && !stopped ? this.take(this.buffer, true) : [];
    this.buffer = "";
    for (const part of this.parts) {
      part.text = part.text.replace(/\n{3,}/g, "\n\n").trim();
      const cites = /\[\d+\]/.test(part.text);
      // A claim about the documents that points at nothing in them is the tutor's own.
      if (part.kind === "source" && !cites) part.kind = "extra";
      // A remark is short. Anything longer explains something, and says where it comes from.
      if (part.kind === "talk" && cites) part.kind = "source";
      if (part.kind === "talk" && countLetters(part.text) > MAX_TALK_LETTERS) part.kind = "extra";
    }
    this.parts.splice(0, this.parts.length, ...this.parts.filter((part) => part.text));
    return events;
  }

  private takeLine(end: number) {
    const line = this.buffer.slice(0, end);
    this.buffer = this.buffer.slice(end + 1);
    return this.take(line, true);
  }

  private take(raw: string, endsLine: boolean): AnswerEvent[] {
    const startsLine = this.lineStart;
    this.lineStart = endsLine;
    const events: AnswerEvent[] = [];
    let text = raw;

    if (startsLine) {
      const mark = text.match(/^\s*\**(@[א-ת]+)\**:?\s*/);
      if (mark?.[1] === TITLE_MARK) {
        this.title ??= cleanText(text.slice(mark[0].length)).replace(/[*[\]"]/g, "") || null;
        return events;
      }
      const kind = mark && KIND_OF.get(mark[1]);
      if (kind) {
        this.kind = kind;
        // The next words open a new part, unless this part is not allowed.
        this.opened = false;
        text = text.slice(mark[0].length);
        if (!text.trim()) return events;
      }
    }
    // After a question comes the student's turn: whatever follows would give the answer away.
    const kind = this.kind ?? "talk";
    if (kind !== "question" && this.isOver) return events;
    if (kind === "question") {
      this.isOver ||= this.parts.length > 0 || this.isExercise;
      if (!this.isExercise && !this.parts.some((part) => part.kind === "hint")) return events;
    }

    if (!text.trim()) {
      const last = this.parts.at(-1);
      if (endsLine && this.opened && last?.text && !last.text.endsWith("\n\n")) {
        last.text += "\n";
        events.push({ type: "text", text: "\n" });
      }
      return events;
    }

    if (kind === "talk" && this.title === null && this.parts.length === 0 && endsLine) {
      // The lighter models sometimes write the title without its mark, as the first remark.
      const line = cleanText(text).replace(/[*[\]"]/g, "");
      if (!/[.!?:,]/.test(line) && countLetters(line) <= MAX_TITLE_LETTERS) {
        this.title = line;
        this.kind = null;
        return events;
      }
    }

    const checked = this.check(text, kind, events);
    if (checked === null) {
      this.dropped++;
      if (endsLine && !startsLine) this.append("\n", events);
      return events;
    }
    if (!this.opened) {
      this.opened = true;
      this.parts.push({ kind, text: "" });
      events.unshift({ type: "part", kind });
    }
    this.append(checked + (endsLine ? "\n" : " "), events);
    return events;
  }

  private append(text: string, events: AnswerEvent[]) {
    const part = this.parts.at(-1);
    if (!part || !this.opened) return;
    part.text += text;
    events.push({ type: "text", text });
  }

  private check(raw: string, kind: TutorPartKind, events: AnswerEvent[]): string | null {
    if (!this.isReadable(raw)) return null;
    // "I did not find page 200" is fine: the student asked for it.
    if (kind !== "missing" && PAGE_MENTION.test(raw)) return null;
    const words = raw.replace(CITATION, "").replace(LIST_MARK, "");
    // Counting words such as "3 תנאים" are part of explaining. Bigger numbers are facts.
    const free = kind === "source" ? 4 : 10;
    const isKnown = (number: string) =>
      this.known.has(number) || (/^\d+$/.test(number) && Number(number) <= free);
    if (!numbersIn(words).every(isKnown)) return null;

    // Headings are not part of the design, so they become bold lines.
    let text = raw.trimEnd().replace(/^\s*#+\s*(.+)$/, "**$1**");
    text = text.replace(QUOTATION, (whole, quoted: string) =>
      quoteCoverage(quoted, this.wording) >= MIN_QUOTE_COVERAGE ? whole : quoted,
    );
    text = text.replace(CITATION, (_, numbers: string) => {
      const shown = new Set<number>();
      for (const number of expand(numbers)) {
        const item = this.items[number - 1];
        if (!item) continue;
        // A few words, such as a table row, may be too short to share enough of them.
        const source = [item.text, ...item.quotes].join(" ");
        if (countLetters(words) >= 25 && !sharesWords(words, source)) continue;
        shown.add(this.numberOf(item, events));
      }
      // Opening the source of a question or a hint would show the answer. It is still kept with
      // the message, so that the next one is about the same material.
      if (kind === "question" || kind === "hint") return "";
      return [...shown].map((number) => ` [${number}]`).join("");
    });
    // Nothing but a citation, for example on a line of its own.
    return text.replace(/\[\d+\]/g, "").trim() ? text : null;
  }

  /** The lighter models sometimes write Arabic letters inside Hebrew words. */
  private isReadable(text: string) {
    return text
      .split(/[^\p{L}\p{M}]+/u)
      .filter((word) => FOREIGN_LETTER.test(word))
      .every((word) => !/\p{Script=Hebrew}/u.test(word) && this.wording.includes(word));
  }

  private numberOf(item: MaterialItem, events: AnswerEvent[]) {
    const before = this.cited.find((entry) => entry.item === item);
    if (before) return before.number;
    const number = this.cited.length + 1;
    this.cited.push({ number, item });
    events.push({ type: "source", number, item });
    return number;
  }
}

function expand(numbers: string) {
  return numbers.split(",").flatMap((part) => {
    const [from, to = from] = part.split(/[–-]/).map(Number);
    return Array.from({ length: Math.min(Math.max(to - from + 1, 0), 10) }, (_, i) => from + i);
  });
}
