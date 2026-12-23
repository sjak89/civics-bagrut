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
  const intro = content.intro?.text ?? content.simple[0]?.text ?? "";
  return scene("talk", title, [
    beat(`שלום! היום נלמד יחד על הנושא: ${title}.`, { mood: "happy" }),
    ...sentences(intro)
      .slice(0, 3)
      .map((say) => beat(say)),
    beat("אני אסביר ואראה דוגמאות, ואפשר לעצור אותי בכל רגע ולשאול.", { mood: "happy" }),
  ]);
}

/** The same for a film about anything the student wrote. */
export const filmOpening = (topic: string) =>
  scene("talk", topic.length > 60 ? "הסרטון שלך" : topic, [
    beat(`בשמחה! הנושא שלנו הוא: ${topic}.`, { mood: "happy" }),
    beat("אני חושב רגע על הסבר טוב, ומצייר את הדמויות. מיד מתחילים.", { mood: "happy" }),
  ]);

export const closingScene = (title: string) =>
  scene("talk", "סיימנו!", [
    beat(`זהו, סיימנו את השיעור על ${title}. כל הכבוד!`, { mood: "happy" }),
  ]);

/** The questions of the lesson's own check, for the middle and the end. */
export const checkScenes = (content: LessonContent): CheckScene[] =>
  content.quiz.slice(0, 2).map(({ question, options, correctIndex, explanation }) => ({
    kind: "check",
    title: "עכשיו תורך",
    question,
    options,
    correctIndex,
    explanation,
  }));

/** The figures of the written lesson, for when the AI cannot make new ones. */
export function scenesFromLesson(content: LessonContent): ShownScene[] {
  const short = (text: string) => (text.length > 110 ? `${text.slice(0, 107).trimEnd()}…` : text);
  return [
    ...content.simple.slice(0, 1).map((item) => talk("בפשטות", item.text)),
    ...content.definitions
      .slice(0, 3)
      .map((item) =>
        scene("parts", "מה זה אומר?", [
          beat(`${item.term}: ${item.text}`, { icon: "book", label: item.term, detail: item.text }),
        ]),
      ),
    ...content.visuals.slice(0, 2).map((item) =>
      scene(
        item.kind,
        item.text,
        item.items.map(({ label, detail }) =>
          beat(`${label}. ${detail}`, { label, detail: short(detail) }),
        ),
      ),
    ),
    ...content.examples
      .slice(0, 2)
      .map((item) => ({ ...talk(item.title, item.text), place: "street" as const })),
    ...content.distinctions.slice(0, 1).map((item) =>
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
    ...content.mistakes
      .slice(0, 1)
      .map((item) =>
        scene("mistake", "טעות נפוצה", [
          beat(`יש מי שחושבים כך: ${item.mistake}`, { icon: "no", label: item.mistake }),
          beat(`אבל בעצם: ${item.text}`, { icon: "yes", label: item.text }),
        ]),
      ),
    ...(content.keyPoints.length > 0
      ? [
          scene(
            "points",
            "מה לזכור לבחינה",
            content.keyPoints
              .slice(0, 5)
              .map((item) => beat(item.text, { icon: "star", label: short(item.text) })),
          ),
        ]
      : []),
  ].filter((item) => item.beats.length > 0);
}

/** The whole lesson after its opening: one question in the middle and one near the end. */
export function arrange(title: string, content: LessonContent, scenes: ShownScene[]): Scene[] {
  const [middle, last] = checkScenes(content);
  const half = Math.ceil(scenes.length / 2);
  return [
    ...scenes.slice(0, half),
    ...(middle ? [middle] : []),
    ...scenes.slice(half),
    ...(last ? [last] : []),
    closingScene(title),
  ];
}
