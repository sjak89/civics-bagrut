import { expect, test } from "vitest";

import { checkPoints, lessonPoints } from "@/lib/points";

test("a finished lesson and its check give up to 100 points together", () => {
  expect(lessonPoints({ completed: false, checkScore: null })).toBe(0);
  expect(lessonPoints({ completed: true, checkScore: null })).toBe(50);
  expect(lessonPoints({ completed: true, checkScore: 0 })).toBe(50);
  expect(lessonPoints({ completed: false, checkScore: 67 })).toBe(34);
  expect(lessonPoints({ completed: true, checkScore: 100 })).toBe(100);
});

test("the check gives whole points only", () => {
  expect([33, 67, 80].map(checkPoints)).toEqual([17, 34, 40]);
});
