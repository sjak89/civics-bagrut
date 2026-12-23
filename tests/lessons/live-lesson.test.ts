import { describe, expect, it } from "vitest";

import { arrange, scenesFromLesson, sentences } from "@/features/learn/live/scenes";
import { toSpeech } from "@/features/voice/read-aloud";
import { partAt } from "@/features/voice/voices";
import { checkScene } from "@/server/lessons/scenes";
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

  it("leaves out scenes that miss what they show", () => {
    expect(checkScene(draft({ kind: "compare", first: "א", second: "ב" }), "")).toBeNull();
    expect(checkScene(draft({ kind: "mistake", beats: [beat("רק אחת.")] }), "")).toBeNull();
    expect(
      checkScene(draft({ beats: [beat("אחת.", { label: "" }), beat("שתיים.")] }), ""),
    ).toBeNull();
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

it("makes scenes from the written lesson, with its question in the middle", () => {
  const scenes = scenesFromLesson(content);
  expect(scenes.map((scene) => scene.kind)).toEqual(["talk", "parts", "mistake", "points"]);
  expect(arrange("נושא", content, scenes).map((scene) => scene.kind)).toEqual([
    "talk",
    "parts",
    "check",
    "mistake",
    "points",
    "talk",
  ]);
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
