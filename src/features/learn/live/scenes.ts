import { endSentence } from "@/lib/format";
import type { LessonContent } from "@/types/domain";

export const SCENE_KINDS = ["story", "steps", "parts", "compare", "mistake", "points"] as const;
export const PLACES = ["street", "court", "parliament", "school", "home", "square"] as const;
export const LOOKS = [
  "boy",
  "girl",
  "man",
  "woman",
  "elder",
  "judge",
  "police",
  "minister",
  "worker",
] as const;
export const MOODS = ["calm", "happy", "sad", "angry"] as const;
export const ICONS = [
  "person",
  "people",
  "scales",
  "gavel",
  "parliament",
  "building",
  "vote",
  "book",
  "shield",
  "heart",
  "money",
  "school",
  "alarm",
  "newspaper",
  "megaphone",
  "lock",
  "key",
  "world",
  "flag",
  "star",
  "warning",
  "yes",
  "no",
  "home",
  "agreement",
  "document",
  "idea",
  "question",
  "time",
  "eye",
  "work",
] as const;

export type Place = (typeof PLACES)[number];
export type Look = (typeof LOOKS)[number];
export type Mood = (typeof MOODS)[number];
export type SceneIcon = (typeof ICONS)[number];

/** One or two spoken sentences, and what appears on the screen when they begin. */
export interface Beat {
  say: string;
  icon: SceneIcon;
  /** In a story: what the actor says in a speech bubble. */
  label: string;
  detail: string;
  /** Only in a comparison: the side of the second concept. */
  other: string;
  /** Only in a story: the number of the actor, from 1. */
  actor: number;
  mood: Mood;
}

export interface ShownScene {
  /** talk: the teacher speaks to the student, without a figure. */
  kind: (typeof SCENE_KINDS)[number] | "talk";
  title: string;
  place: Place;
  first: string;
  second: string;
  actors: { name: string; look: Look }[];
  beats: Beat[];
}

/** The teacher stops, and the student answers. */
export interface CheckScene {
  kind: "check";
  title: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type Scene = ShownScene | CheckScene;

const beat = (say: string, more: Partial<Beat> = {}): Beat => ({
  say,
  icon: "idea",
  label: "",
  detail: "",
  other: "",
  actor: 0,
  mood: "calm",
  ...more,
});
const scene = (
  kind: ShownScene["kind"],
  title: string,
  beats: Beat[],
  more: Partial<ShownScene> = {},
): ShownScene => ({
  kind,
  title,
  place: "school",
  first: "",
  second: "",
  actors: [],
  beats,
  ...more,
});

/** Cuts a paragraph into pieces of one or two sentences. */
export function sentences(text: string, max = 180) {
  const pieces: string[] = [];
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/).filter((item) => item.trim())) {
    const last = pieces.at(-1);
    if (last && last.length + sentence.length < max) pieces[pieces.length - 1] += ` ${sentence}`;
    else pieces.push(sentence.trim());
  }
  return pieces;
}

const talk = (title: string, text: string) =>
  scene(
    "talk",
    title,
    sentences(text).map((say) => beat(say)),
  );

/** Starts at once, while the rest of the lesson is still being made. */
export function openingScene(title: string, content: LessonContent) {
  // All of the intro, because no other scene explains it.
  const intro = content.intro?.text ?? "";
  return scene("talk", title, [
    beat(endSentence(`שלום! היום נלמד יחד על הנושא: ${title}`), { mood: "happy" }),
    ...sentences(intro).map((say) => beat(say)),
    beat("אני אסביר ואראה דוגמאות, ואפשר לעצור אותי בכל רגע ולשאול.", { mood: "happy" }),
  ]);
}

/** The same for a film about anything the student wrote. */
export const filmOpening = (topic: string) =>
  scene("talk", topic.length > 60 ? "הסרטון שלך" : topic, [
    beat(endSentence(`בשמחה! בואו נדבר על: ${topic}`), { mood: "happy" }),
  ]);

export const closingScene = (title: string) =>
  scene("talk", "סיימנו!", [
    beat(`זהו, סיימנו את השיעור על ${title.replace(/[?!.]+$/, "")}. כל הכבוד!`, { mood: "happy" }),
  ]);

/** Whether only the summary and the goodbye are left from this scene on. */
export function isClosing(scenes: Scene[], index: number) {
  const goodbye = scenes.length - 1;
  if (index < 1) return false;
  return index >= goodbye || (index === goodbye - 1 && scenes[index].kind === "points");
}

/** One thing that is written in the lesson, and how it looks when only its own words are said. */
export interface LessonItem {
  text: string;
  scene: ShownScene;
  /** It is about the same thing as the item before it, so both stay in one part of the film. */
  follows?: boolean;
  /** It only sums up what other items say. */
  isRecap?: boolean;
}

/** The beginnings of the words, without the letters that Hebrew joins to them. */
const stemsOf = (text: string) => [
  ...new Set(
    (text.match(/[א-ת]{4,}/g) ?? []).map((word) =>
      (word.length > 4 ? word.replace(/^[והבכלמש]{1,2}(?=.{3})/, "") : word).slice(0, 4),
    ),
  ),
];
/** How much of `text` another text also has, between 0 and 1. */
export function shareIn(text: string, other: string) {
  const stems = stemsOf(text);
  if (stems.length === 0) return 1;
  return stems.filter((stem) => other.includes(stem)).length / stems.length;
}

const MAX_KEY_POINTS = 5;
/** A definition that a paragraph has almost word for word is not explained again. */
const SAME = 0.85;
const PART_LENGTH = 1600;
const MAX_PARTS = 6;

/**
 * Everything the lesson teaches, in the order of the film. The opening scene has the intro.
 * A written lesson says the same thing in several places: in the explanation, in simple words
 * and as a definition. Here these stand together, so that the teacher explains them once.
 */
export function lessonItems(content: LessonContent): LessonItem[] {
  const short = (text: string) => (text.length > 110 ? `${text.slice(0, 107).trimEnd()}…` : text);
  const toItem = (item: ShownScene): LessonItem => ({
    scene: item,
    text: [item.title, ...item.beats.map((part) => part.say)].join("\n"),
  });
  const explained = content.sections.flatMap((section) =>
    section.blocks.map((block) => talk(section.title, block.text)),
  );
  // The simple words tell the whole explanation once more, so they only stand in for it.
  const base = (
    explained.length > 0 ? explained : content.simple.map((item) => talk("בפשטות", item.text))
  ).map(toItem);
  const definitions = content.definitions
    .filter((item) => !base.some(({ text }) => shareIn(item.text, text) >= SAME))
    .map((item) =>
      scene("parts", "מה זה אומר?", [
        beat(`${item.term}: ${item.text}`, { icon: "book", label: item.term, detail: item.text }),
      ]),
    );
  const others = [
    ...definitions,
    ...content.visuals.map((item) =>
      scene(
        item.kind,
        item.text,
        item.items.map(({ label, detail }) =>
          beat(`${label}. ${detail}`, { label, detail: short(detail) }),
        ),
      ),
    ),
    ...content.examples.map((item) => ({
      ...talk(item.title, item.text),
      place: "street" as const,
    })),
    ...content.distinctions.map((item) =>
      scene(
        "compare",
        `${item.first} מול ${item.second}`,
        item.rows.map((row) =>
          beat(`${row.aspect}. ${item.first}: ${row.first}. ${item.second}: ${row.second}.`, {
            label: row.aspect,
            detail: row.first,
            other: row.second,
          }),
        ),
        { first: item.first, second: item.second },
      ),
    ),
    ...content.connections.map((item) => talk(`הקשר אל ${item.concept}`, item.text)),
    ...content.mistakes.map((item) =>
      scene("mistake", "טעות נפוצה", [
        beat(`יש מי שחושבים כך: ${item.mistake}`, { icon: "no", label: item.mistake }),
        beat(`אבל בעצם: ${item.text}`, { icon: "yes", label: item.text }),
      ]),
    ),
  ].map(toItem);
  // Each of them follows the paragraph that is about the same thing.
  const following: LessonItem[][] = base.map(() => []);
  const rest: LessonItem[] = [];
  for (const item of others) {
    const shares = base.map(({ text }) => shareIn(item.text, text));
    (following[shares.indexOf(Math.max(...shares))] ?? rest).push(item);
  }
  const recap = scene(
    "points",
    "מה לזכור לבחינה",
    content.keyPoints
      .slice(0, MAX_KEY_POINTS)
      .map((item) => beat(item.text, { icon: "star", label: short(item.text) })),
  );
  return [
    ...base.flatMap((item, index) => [
      item,
      ...following[index].map((other) => ({ ...other, follows: true })),
    ]),
    ...rest,
    ...content.conflicts.map((item) => toItem(talk("כאן החומרים לא מסכימים", item.text))),
    { ...toItem(recap), isRecap: true },
  ].filter((item) => item.scene.beats.length > 0);
}

/**
 * Cuts the lesson into parts of about the same length. Each part gets scenes of its own, so
 * that a long lesson is explained as fully as a short one.
 */
export function lessonParts(content: LessonContent): LessonItem[][] {
  const items = lessonItems(content);
  const total = items.reduce((sum, item) => sum + item.text.length, 0);
  const count = Math.min(MAX_PARTS, Math.max(1, Math.round(total / PART_LENGTH)));
  const parts: LessonItem[][] = Array.from({ length: count }, () => []);
  const groups: LessonItem[][] = [];
  for (const item of items) {
    if (item.follows) groups.at(-1)!.push(item);
    else groups.push([item]);
  }
  let before = 0;
  for (const group of groups) {
    const length = group.reduce((sum, item) => sum + item.text.length, 0);
    const middle = before + length / 2;
    parts[Math.min(count - 1, Math.floor((middle / total) * count))].push(...group);
    before += length;
  }
  return parts.filter((part) => part.length > 0);
}

/**
 * The film after its opening, as far as it is ready: every part, and then a question about the
 * lesson. In the last part the question comes before the summary.
 */
export function arrange(
  title: string,
  content: LessonContent,
  parts: ShownScene[][],
  total: number,
): Scene[] {
  return parts.flatMap((scenes, index): Scene[] => {
    const isLast = index === total - 1;
    const quiz = content.quiz[index];
    const check: Scene[] = quiz
      ? [
          {
            kind: "check",
            title: "עכשיו תורך",
            question: quiz.question,
            options: quiz.options,
            correctIndex: quiz.correctIndex,
            explanation: quiz.explanation,
          },
        ]
      : [];
    if (!isLast) return [...scenes, ...check];
    const end = scenes.at(-1)?.kind === "points" ? scenes.length - 1 : scenes.length;
    return [...scenes.slice(0, end), ...check, ...scenes.slice(end), closingScene(title)];
  });
}
