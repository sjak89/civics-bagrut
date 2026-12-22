import { describe, expect, it } from "vitest";

import { oralExamModes } from "@/features/oral-exam/modes";
import {
  decide,
  stagesOf,
  type Asked,
  type Candidate,
  type Coverage,
} from "@/server/oral-exam/steps";

const skills: Candidate["skill"][] = [
  "definition",
  "concept",
  "example",
  "comparison",
  "scenario",
  "application",
];
/** An easy and a hard question of every kind. */
const plan: Candidate[] = skills.flatMap((skill, i) =>
  [1, 3].map((difficulty, j) => ({
    number: i * 2 + j + 1,
    skill,
    difficulty,
    topic: `נושא ${i}-${j}`,
  })),
);
const intro: Asked = { number: null, coverage: null, followUps: 0 };

/** Runs a whole examination in which every answer gets the same note. */
function run(coverage: Coverage, secondsEach: number) {
  const asked: Asked[] = [{ ...intro }];
  const steps: string[] = [];
  let elapsedSeconds = 0;
  for (let i = 0; i < 100; i++) {
    elapsedSeconds += secondsEach;
    const decision = decide({ mode: "short", plan, asked, coverage, elapsedSeconds });
    steps.push(decision.type);
    if (decision.type === "finish") return { asked, steps, elapsedSeconds };
    if (decision.type === "ask") {
      asked.at(-1)!.coverage = coverage;
      asked.push({ number: decision.number, coverage: null, followUps: 0 });
    } else asked.at(-1)!.followUps++;
  }
  throw new Error("The examination did not end.");
}

const asQuestions = (asked: Asked[]) =>
  asked.flatMap(({ number }) => plan.find((question) => question.number === number) ?? []);

describe("the steps of an examination", () => {
  it("asks every kind of question, in order, and never the same one twice", () => {
    const { asked } = run("full", 20);
    expect(asQuestions(asked).map((question) => question.skill)).toEqual(skills);
    expect(new Set(asked.map((question) => question.number)).size).toBe(asked.length);
  });

  it("gets harder after good answers and easier after wrong ones", () => {
    expect(
      asQuestions(run("full", 20).asked)
        .slice(1)
        .every((q) => q.difficulty === 3),
    ).toBe(true);
    expect(asQuestions(run("wrong", 20).asked).every((q) => q.difficulty === 1)).toBe(true);
  });

  it("asks for clarification only once in a short examination", () => {
    const { asked } = run("partial", 10);
    expect(asked.slice(1).every((question) => question.followUps === 1)).toBe(true);
  });

  it("does not follow up on a wrong answer or on the opening question", () => {
    expect(run("wrong", 20).steps).not.toContain("clarify");
    const first = decide({
      mode: "short",
      plan,
      asked: [intro],
      coverage: "partial",
      elapsedSeconds: 20,
    });
    expect(first.type).toBe("ask");
  });

  it("ends in time when answers are long", () => {
    const { elapsedSeconds } = run("partial", 70);
    expect(elapsedSeconds).toBeLessThanOrEqual(oralExamModes.short.maxMinutes * 60 + 70);
  });

  it("spreads the kinds over every length", () => {
    for (const { questions } of Object.values(oralExamModes)) {
      expect(new Set(stagesOf(questions)).size).toBe(6);
    }
  });
});
