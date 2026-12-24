import { describe, expect, it } from "vitest";

import { arrange, lessonItems, lessonParts, sentences } from "@/features/learn/live/scenes";
import { toSpeech } from "@/features/voice/read-aloud";
import { partAt } from "@/features/voice/voices";
import { checkScene, isSaid, makeScenes, withSkipped } from "@/server/lessons/scenes";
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

  it("is added in the words of the lesson, in its place", () => {
    const made = [said("גם הממשלה כפופה לחוק.", [0]), said("והשופטים עצמאיים לגמרי.", [2])];
    expect(withSkipped(items, made).map((scene) => scene.title)).toEqual([
      "סצנה",
      "במילים: אזרחים מצביעים בקלפי",
      "סצנה",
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
    const [, added] = withSkipped(definitions, [said("משהו אחר.", [])]);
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
    const ask = async ({ text }: { text: string }) => {
      asked.push(text);
      const isFirst = asked.length === 1;
      const say = isFirst ? "גם הממשלה כפופה לחוק." : "האזרחים מצביעים והשופטים עצמאיים.";
      return {
        scenes: [
          { ...draft({ beats: [beat(say), beat("המשך.")] }), items: isFirst ? [1] : [2, 3] },
        ],
      };
    };
    const scenes = await makeScenes("נושא", long, 0, ask as never);
    expect(asked[1]).not.toContain("הממשלה");
    expect(scenes.map((scene) => scene.beats[0].say)).toEqual([
      "גם הממשלה כפופה לחוק.",
      "האזרחים מצביעים והשופטים עצמאיים.",
    ]);
  });

  it("is not the whole part: an answer that cannot be shown is asked for again", async () => {
    let asked = 0;
    const ask = async () => ({
      scenes: ++asked === 1 ? [] : [{ ...draft(), items: [1, 2, 3, 4] }],
    });
    const scenes = await makeScenes("נושא", content, 0, ask as never);
    expect(scenes.some((scene) => scene.title === "כותרת")).toBe(true);
    await expect(
      makeScenes("נושא", content, 0, (async () => ({ scenes: [] })) as never),
    ).rejects.toThrow("לא מתאימה");
  });

  it("is noticed also when a scene only claims to explain it", () => {
    const made = [said("גם הממשלה כפופה לחוק, והשופטים עצמאיים.", [0, 1, 2])];
    expect(withSkipped(items, made).map((scene) => scene.title)).toEqual([
      "סצנה",
      "במילים: אזרחים מצביעים בקלפי",
    ]);
    expect(isSaid("כל האזרחים הולכים להצביע", "אזרחים שמצביעים בבחירות")).toBe(true);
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
