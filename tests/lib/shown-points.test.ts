import { expect, it } from "vitest";

import { addPoints, countedPoints, shownPoints } from "@/lib/shown-points";

it("shows earned points before the server counted them, and never twice", () => {
  expect(shownPoints(100)).toBe(100);
  countedPoints(100);
  addPoints(50);
  expect(shownPoints(100)).toBe(150);
  addPoints(40);
  // The server knows about the first ones only.
  countedPoints(150);
  expect(shownPoints(150)).toBe(190);
  countedPoints(190);
  expect(shownPoints(190)).toBe(190);
  // Points from another device are not taken for something that was earned here.
  countedPoints(240);
  expect(shownPoints(240)).toBe(240);
  addPoints(-50);
  expect(shownPoints(240)).toBe(190);
  countedPoints(190);
  expect(shownPoints(190)).toBe(190);
});
