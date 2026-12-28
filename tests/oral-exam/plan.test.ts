import { expect, test } from "vitest";

import { chooseQuestions, type BagrutQuestion } from "@/server/oral-exam/plan";
import { SKILLS } from "@/server/oral-exam/steps";

const question = (id: string, change: Partial<BagrutQuestion> = {}): BagrutQuestion => ({
  source: "קיץ, שאלה 1",
  topic: id,
  chapterId: "democracy",
  lessonId: "democracy-1",
  skill: "definition",
  difficulty: 1,
  passage: null,
  prompt: `שאלה ${id}`,
  criteria: [{ text: "הצגה", points: 100 }],
  modelAnswer: "תשובה",
  explanation: "הסבר",
  ...change,
});
const choose = (bank: BagrutQuestion[], recent: string[] = [], lessons: string[] = []) =>
  chooseQuestions({ mode: "short", bank, recent, lessonIds: new Set(lessons), random: () => 0.5 });

test("asks every kind of question, and each question once", () => {
  const bank = SKILLS.flatMap((skill) =>
    ["א", "ב", "ג"].map((place) => question(`${skill} ${place}`, { skill })),
  );
  const chosen = choose(bank);
  expect(new Set(chosen.map((item) => item.skill))).toEqual(new Set(SKILLS));
  expect(new Set(chosen.map((item) => item.prompt)).size).toBe(chosen.length);
  expect(chosen.map((item) => item.number)).toEqual(chosen.map((_, index) => index + 1));
});

test("what was asked lately comes last, also when it was asked with its passage", () => {
  const bank = Array.from({ length: 12 }, (_, index) => question(String(index + 1)));
  const chosen = choose(bank, ["הקטע\nשאלה 1", "שאלה 2"]);
  expect(chosen.map((item) => item.prompt)).not.toContain("שאלה 1");
  expect(chosen.map((item) => item.prompt)).not.toContain("שאלה 2");
});

test("asks about an elective cluster first only with material on it", () => {
  const elective = question("אשכול", { chapterId: "elective", lessonId: "elective-2" });
  const bank = [elective, ...Array.from({ length: 12 }, (_, index) => question(`${index}`))];
  expect(choose(bank).map((item) => item.topic)).not.toContain("אשכול");
  expect(choose(bank, [], ["elective-2"])[0].topic).toBe("אשכול");
});
