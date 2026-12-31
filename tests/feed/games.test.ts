import { describe, expect, it } from "vitest";

import { CHAPTERS } from "@/features/feed/chapters";
import { ALL, Bank } from "@/features/feed/games/bank";
import { marksOf } from "@/features/feed/games/letters";
import { Sorting } from "@/features/feed/games/sorting";

const chapters = CHAPTERS.map(([id]) => id);
const isUnique = (list: string[]) => new Set(list).size === list.length;

describe("what the games ask", () => {
  it("belongs to a chapter that the app has", () => {
    const { questions, sorts, facts, pairs, riddles, mistakes, drawings, times } = ALL;
    for (const item of [
      ...questions,
      ...sorts,
      ...facts,
      ...pairs,
      ...riddles,
      ...mistakes,
      ...drawings,
      ...times,
    ])
      expect(chapters, JSON.stringify(item)).toContain(item.chapterId);
  });

  it.each([...ALL.questions, ...ALL.riddles])("$answer has three other answers", (item) => {
    const all = [item.answer, ...item.others];
    expect(all.length).toBeGreaterThanOrEqual(4);
    expect(all.every(Boolean)).toBe(true);
    expect(isUnique(all)).toBe(true);
    if ("hints" in item) expect(item.hints).toHaveLength(4);
    else expect(item.question.length).toBeLessThanOrEqual(60);
  });

  it.each(ALL.sorts)("$title is told apart from the rest", ({ belongs, others }) => {
    expect(belongs.length).toBeGreaterThanOrEqual(3);
    expect(others.length).toBeGreaterThanOrEqual(3);
    expect(isUnique([...belongs, ...others])).toBe(true);
  });

  it("has true and false sentences, and a reason for each", () => {
    expect(isUnique(ALL.facts.map((fact) => fact.text))).toBe(true);
    expect(ALL.facts.every((fact) => fact.text && fact.why)).toBe(true);
    const share = ALL.facts.filter((fact) => fact.isTrue).length / ALL.facts.length;
    expect(share).toBeGreaterThan(0.35);
    expect(share).toBeLessThan(0.65);
  });

  it.each(ALL.mistakes)("$wrong stands in its sentence instead of $answer", (mistake) => {
    expect(mistake.wrong).not.toBe("");
    expect(mistake.why).toBeTruthy();
    expect([mistake.answer, ...mistake.others]).not.toContain(mistake.wrong);
    expect(isUnique([mistake.answer, ...mistake.others])).toBe(true);
  });

  it.each(ALL.boards)("a board has four groups of four words", (...groups) => {
    const words = groups.flatMap((group) => group.words);
    expect(groups.map((group) => group.words.length)).toEqual([4, 4, 4, 4]);
    expect(isUnique(words)).toBe(true);
  });

  it("has a clue for every hidden word, and a list to check every drawing by", () => {
    for (const { word, clue } of ALL.words) {
      expect(word).toMatch(/^[א-ת]{3,7}$/);
      expect(clue).toBeTruthy();
      expect(clue).not.toContain(word);
    }
    for (const drawing of ALL.drawings) {
      expect(drawing.task).toBeTruthy();
      expect(drawing.shows.length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("the bank of a game", () => {
  it("puts the chapters that were just watched first, and repeats nothing", () => {
    const near = ["human-rights", "elections"];
    const { questions } = new Bank(near, 5);
    expect(isUnique(questions.map((item) => item.question))).toBe(true);
    expect(questions).toHaveLength(ALL.questions.length);
    const first = questions.slice(0, 10).filter((item) => near.includes(item.chapterId));
    expect(first.length).toBeGreaterThanOrEqual(5);
  });

  it("always has the right answer among the four", () => {
    const bank = new Bank([], 9);
    for (const question of bank.questions) {
      const options = bank.options(question);
      expect(options).toHaveLength(4);
      expect(options).toContain(question.answer);
    }
  });

  it("sorts round after round, and shows nothing twice in one", () => {
    const sorting = new Sorting(new Bank([], 3), 5);
    for (let round = 0; round < 5; round++) {
      const shown = [];
      while (!sorting.isEmpty) shown.push(sorting.next());
      expect(shown[0].belongs && shown[1].belongs).toBe(true);
      expect(isUnique(shown.map((item) => item.text))).toBe(true);
      expect(shown.some((item) => !item.belongs)).toBe(true);
      expect(sorting.isLast).toBe(round === 4);
      if (round < 4) sorting.nextRound();
    }
    expect(sorting.share).toBe(1);
  });
});

describe("the marks of a guessed word", () => {
  it("marks each letter once", () => {
    expect(marksOf("כנסת", "כנסת")).toEqual(["hit", "hit", "hit", "hit"]);
    // One ל is in its place, so the other one has nothing left to stand for.
    expect(marksOf("ללבו", "לבנה")).toEqual(["hit", "miss", "near", "miss"]);
  });
});
