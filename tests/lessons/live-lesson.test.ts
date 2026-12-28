import { describe, expect, it } from "vitest";

import {
  arrange,
  isClosing,
  lessonItems,
  lessonParts,
  sentences,
  shareIn,
} from "@/features/learn/live/scenes";
import { toSpeech } from "@/features/voice/read-aloud";
import { partAt } from "@/features/voice/voices";
import { chooseFilm } from "@/server/lessons/films";
import {
  checkScene,
  inOwnWords,
  ListReader,
  streamFilm,
  streamLessonScenes,
  toldBefore,
} from "@/server/lessons/scenes";
import type { LessonContent } from "@/types/domain";

const beat = (say: string, more = {}) => ({
  say,
  icon: "idea" as const,
  label: "תווית",
  detail: "",
  other: "",
  actor: 0,
  mood: "calm" as const,
  ...more,
});
const draft = (more: Partial<Parameters<typeof checkScene>[0]> = {}) => ({
  kind: "steps" as const,
  title: "כותרת",
  place: "street" as const,
  actors: [],
  first: "",
  second: "",
  beats: [beat("אחת."), beat("שתיים.")],
  ...more,
});

describe("isClosing", () => {
  const kinds = (...list: string[]) => list.map((kind) => ({ kind })) as never;
  it("begins with the summary, after the last question", () => {
    const film = kinds("talk", "story", "check", "points", "steps", "check", "points", "talk");
    expect([0, 1, 3, 5, 6, 7].filter((index) => isClosing(film, index))).toEqual([6, 7]);
  });
  it("is only the goodbye in a film without a summary", () => {
    const film = kinds("talk", "story", "talk", "talk", "talk");
    expect([1, 2, 3, 4].filter((index) => isClosing(film, index))).toEqual([4]);
  });
  it("never begins with the opening", () => {
    expect(isClosing(kinds("talk", "talk"), 0)).toBe(false);
  });
});

describe("checkScene", () => {
  it("leaves out numbers that the lesson does not have", () => {
    const scene = draft({ beats: [beat("זה קרה בשנת 1957."), beat("ואז נגמר.")] });
    expect(checkScene(scene, "השיעור")).toBeNull();
    expect(checkScene(scene, "פסק הדין משנת 1957")).not.toBeNull();
  });

  it("allows an age in a story, and no actor who does not exist", () => {
    const story = draft({
      kind: "story",
      actors: [{ name: "מאיה", look: "girl" }],
      beats: [beat("מאיה בת 17.", { actor: 1 }), beat("ואז.", { actor: 4 })],
    });
    expect(checkScene(story, "השיעור")?.beats.map((item) => item.actor)).toEqual([1, 0]);
  });

  it("only speaks when the picture is not complete", () => {
    const kindOf = (more: Parameters<typeof draft>[0]) => checkScene(draft(more), "")?.kind;
    expect(kindOf({ kind: "compare", first: "א", second: "ב" })).toBe("talk");
    expect(kindOf({ kind: "story" })).toBe("talk");
    expect(kindOf({ beats: [beat("אחת.", { label: "" }), beat("שתיים.")] })).toBe("talk");
    // One definition can stand alone, but a mistake without its correction cannot.
    expect(kindOf({ kind: "parts", beats: [beat("הגדרה.")] })).toBe("parts");
    expect(kindOf({ kind: "mistake", beats: [beat("רק אחת.")] })).toBeUndefined();
    expect(kindOf({ beats: [] })).toBeUndefined();
  });
});

const block = (text: string) => ({ id: "x", text, factIds: [] });
const content: LessonContent = {
  version: 1,
  minutes: 5,
  intro: block("פתיחה."),
  sections: [],
  visuals: [],
  simple: [block("הסבר פשוט. עוד משפט.")],
  definitions: [{ ...block("כולם כפופים לחוק."), term: "שלטון החוק" }],
  examples: [],
  connections: [],
  mistakes: [{ ...block("הוא חל על כולם."), mistake: "החוק חל רק על אזרחים" }],
  distinctions: [],
  examQuestions: [],
  keyPoints: [block("נקודה.")],
  quiz: [{ question: "?", options: ["א", "ב"], correctIndex: 1, explanation: "כי.", factIds: [] }],
  conflicts: [],
  gaps: [],
};

it("makes scenes from the written lesson, with its question before the summary", () => {
  const scenes = lessonItems(content).map((item) => item.scene);
  expect(scenes.map((scene) => scene.kind)).toEqual(["talk", "parts", "mistake", "points"]);
  expect(arrange("נושא", content, [scenes], 1).map((scene) => scene.kind)).toEqual([
    "talk",
    "parts",
    "mistake",
    "check",
    "points",
    "talk",
  ]);
});

it("puts what is about the same thing together, and tells it once", () => {
  const items = lessonItems({
    ...content,
    sections: [
      { title: "חוק", blocks: [block("שלטון החוק קובע שכולם כפופים לחוק.")] },
      { title: "בחירות", blocks: [block("אזרחים מצביעים בקלפי בבחירות חשאיות.")] },
    ],
    definitions: [
      { ...block("כולם כפופים לחוק."), term: "שלטון החוק" },
      { ...block("הצבעה בבחירות שאיש אינו רואה."), term: "חשאיות" },
    ],
    mistakes: [{ ...block("גם הממשלה כפופה לחוק."), mistake: "החוק לא חל על הממשלה" }],
  });
  expect(items.map((item) => item.scene.title)).toEqual([
    "חוק",
    "טעות נפוצה",
    "בחירות",
    "מה זה אומר?",
    "מה לזכור לבחינה",
  ]);
});

it("keeps a definition in the part of the film that has its paragraph", () => {
  const filler = (i: number) => block(`פסקה ${i}. ${"מילה ".repeat(60)}`);
  const long = {
    ...content,
    sections: [
      {
        title: "חלק",
        blocks: [...Array.from({ length: 5 }, (_, i) => filler(i)), block("כולם כפופים לחוק.")],
      },
    ],
    definitions: [{ ...block(`כפופים לחוק. ${"הרחבה ".repeat(200)}`), term: "שלטון החוק" }],
  };
  const parts = lessonParts(long);
  expect(parts.length).toBeGreaterThan(1);
  const home = parts.find((part) => part.some((item) => item.text.includes("כולם כפופים")))!;
  expect(home.some((item) => item.text.includes("הרחבה"))).toBe(true);
});

it("knows which paragraphs were already told", () => {
  const item = (text: string) => ({ text, scene: lessonItems(content)[0].scene });
  const items = [
    item("אפליה פסולה היא יחס שונה בלי סיבה רלוונטית"),
    item("הזכות לקניין מגינה על רכוש"),
    item("יחס שונה בלי סיבה רלוונטית נקרא אפליה"),
  ];
  expect(toldBefore(items)).toEqual([null, null, 0]);
});

it("gives another film each time, as long as there is one", () => {
  expect(chooseFilm(["new", "old"], [])).toEqual({ id: "new", isUnseen: true, others: 1 });
  expect(chooseFilm(["new", "old"], ["new"])).toEqual({ id: "old", isUnseen: true, others: 0 });
  // All were seen: the one from the longest ago.
  expect(chooseFilm(["new", "old"], ["old", "new"]).id).toBe("new");
  expect(chooseFilm([], ["old"])).toEqual({ id: null, isUnseen: false, others: 0 });
});

it("cuts a long lesson into parts without losing a paragraph", () => {
  const blocks = Array.from({ length: 40 }, (_, i) => block(`פסקה ${i}. ${"מילה ".repeat(30)}`));
  const long = { ...content, sections: [{ title: "חלק", blocks }] };
  const parts = lessonParts(long);
  expect(parts.length).toBe(4);
  expect(parts.flat()).toEqual(lessonItems(long));
  expect(Math.max(...parts.map((part) => part.length))).toBeLessThan(14);
  // Only the last part ends the film.
  const ready = parts.slice(0, 2).map((part) => part.map((item) => item.scene));
  expect(arrange("נושא", long, ready, 4).at(-1)?.title).not.toBe("סיימנו!");
});

/** As the AI sends it: cut anywhere. */
const inPieces = (value: unknown) => JSON.stringify(value).match(/[^]{1,7}/g)!;
async function all<T>(events: AsyncIterable<T>) {
  const list: T[] = [];
  for await (const event of events) list.push(event);
  return list;
}

describe("scenes that arrive while they are written", () => {
  const named = (title: string, more = {}) => ({ ...draft({ title, ...more }), items: [1, 2] });

  it("are found as soon as each is whole", () => {
    const reader = new ListReader();
    const list = [{ a: '}]"\\' }, { a: { b: [1, { c: 2 }] } }];
    const found = inPieces({ before: "[{", scenes: list, question: { options: ["x"] } }).map(
      (piece) => reader.add(piece),
    );
    expect(found.flat()).toEqual(list);
    expect(found.findIndex((items) => items.length > 0)).toBeLessThan(found.length / 2);
  });

  it("are shown before the answer ends, also when it then breaks off", async () => {
    const stream = async function* () {
      yield* inPieces({ scenes: [named("ראשונה"), named("שנייה")] }).slice(0, -12);
      throw new Error("broken");
    };
    const scenes = await all(streamLessonScenes("נושא", content, 0, stream));
    expect(scenes[0].title).toBe("ראשונה");
    // The rest of the lesson follows in its own words.
    expect(scenes.length).toBeGreaterThan(1);
  });

  it("keep the summary for the end", async () => {
    const answer = {
      refusal: "",
      in_material: true,
      scenes: [named("הסבר"), named("סיכום", { kind: "points" })],
      question: { question: "מה?", options: ["א", "ב"], correct: 1, explanation: "כי." },
    };
    const stream = async function* () {
      yield* inPieces(answer);
    };
    const events = await all(streamFilm("נושא", "חומר", stream));
    expect(events.map((event) => (event.type === "scene" ? event.scene.title : event))).toEqual([
      "הסבר",
      "עכשיו תורך",
      "סיכום",
      { type: "end", inMaterial: true },
    ]);
  });

  it("are not made for a topic that is refused", async () => {
    const stream = async function* () {
      yield* inPieces({
        refusal: "על זה לא נדבר.",
        in_material: false,
        scenes: [],
        question: { question: "", options: [], correct: 1, explanation: "" },
      });
    };
    await expect(all(streamFilm("נושא", "", stream))).rejects.toThrow("על זה לא נדבר.");
  });
});

describe("what the AI skipped", () => {
  const item = (text: string) => ({
    text,
    scene: checkScene(draft({ title: `במילים: ${text}` }), "")!,
  });
  const said = (say: string, items: number[]) => ({
    scene: checkScene(draft({ title: "סצנה", beats: [beat(say), beat("המשך.")] }), "")!,
    items,
  });
  const items = [item("הממשלה כפופה לחוקים"), item("אזרחים מצביעים בקלפי"), item("שופטים עצמאיים")];

  it("is told in the words of the lesson", () => {
    const made = [said("גם הממשלה כפופה לחוק.", [0]), said("והשופטים עצמאיים לגמרי.", [2])];
    expect(inOwnWords(items, made).map((scene) => scene.title)).toEqual([
      "במילים: אזרחים מצביעים בקלפי",
    ]);
  });

  it("shares one picture when several definitions follow each other", () => {
    const definitions = lessonItems({
      ...content,
      simple: [],
      mistakes: [],
      keyPoints: [],
      definitions: ["שלטון החוק", "הפרדת רשויות"].map((term) => ({ ...block("הסבר."), term })),
    });
    const [added] = inOwnWords(definitions, [said("משהו אחר.", [])]);
    expect(added.beats.map((item) => item.label)).toEqual(["שלטון החוק", "הפרדת רשויות"]);
  });

  it("is asked for once more when it is a lot", async () => {
    const long = {
      ...content,
      keyPoints: [],
      mistakes: [],
      definitions: [],
      simple: ["הממשלה כפופה לחוקים", "אזרחים מצביעים בקלפי", "שופטים עצמאיים"].map(block),
    };
    const asked: string[] = [];
    const stream = async function* ({ text }: { text: string }) {
      asked.push(text);
      const isFirst = asked.length === 1;
      const say = isFirst ? "גם הממשלה כפופה לחוק." : "האזרחים מצביעים והשופטים עצמאיים.";
      yield* inPieces({
        scenes: [
          { ...draft({ beats: [beat(say), beat("המשך.")] }), items: isFirst ? [1] : [2, 3] },
        ],
      });
    };
    const scenes = await all(streamLessonScenes("נושא", long, 0, stream));
    expect(asked[1]).not.toContain("הממשלה");
    expect(scenes.map((scene) => scene.beats[0].say)).toEqual([
      "גם הממשלה כפופה לחוק.",
      "האזרחים מצביעים והשופטים עצמאיים.",
    ]);
  });

  it("is not the whole part: an answer that cannot be shown is asked for again", async () => {
    let asked = 0;
    const stream = async function* () {
      yield* inPieces({ scenes: ++asked === 1 ? [] : [{ ...draft(), items: [1, 2, 3, 4] }] });
    };
    const scenes = await all(streamLessonScenes("נושא", content, 0, stream));
    expect(scenes.some((scene) => scene.title === "כותרת")).toBe(true);
    const nothing = async function* () {
      yield* inPieces({ scenes: [] });
    };
    await expect(all(streamLessonScenes("נושא", content, 0, nothing))).rejects.toThrow("לא מתאימה");
  });

  it("is noticed also when a scene only claims to explain it", () => {
    const made = [said("גם הממשלה כפופה לחוק, והשופטים עצמאיים.", [0, 1, 2])];
    expect(inOwnWords(items, made).map((scene) => scene.title)).toEqual([
      "במילים: אזרחים מצביעים בקלפי",
    ]);
    expect(shareIn("כל האזרחים הולכים להצביע", "אזרחים שמצביעים בבחירות")).toBeGreaterThan(0.3);
  });
});

it("finds the part that is being said", () => {
  const parts = ["1234", "123456"];
  expect([0, 0.39, 0.41, 1].map((share) => partAt(parts, share))).toEqual([0, 0, 1, 1]);
});

it("prepares a written answer for speech", () => {
  expect(toSpeech("**שלטון החוק** [1]\n- סעיף [2, 3]\n| א | ב |\n|---|---|")).toBe(
    "שלטון החוק \nסעיף \nא, ב",
  );
  expect(sentences("אחת. שתיים.\nשלוש.", 12)).toEqual(["אחת. שתיים.", "שלוש."]);
});
