import { expect, test } from "@playwright/test";

import {
  activityGrid,
  currentWeek,
  israelDate,
  streakDays,
  weekStart,
} from "../src/lib/study-days";

const day = (date: string, seconds = 600, actions = 0) => ({ date, seconds, actions });

test("days and weeks follow Israel time and start on Sunday", () => {
  expect(israelDate(new Date("2026-12-21T22:30:00Z"))).toBe("2026-12-22");
  expect(israelDate(new Date("2026-07-01T21:30:00Z"))).toBe("2026-07-02");
  expect(weekStart("2026-12-22")).toBe("2026-12-20");
  expect(weekStart("2026-12-20")).toBe("2026-12-20");
  const week = currentWeek([day("2026-12-20"), day("2026-12-19")], "2026-12-22");
  expect(week.map((item) => item.minutes)).toEqual([10, 0, 0, 0, 0, 0, 0]);
  const grid = activityGrid([day("2026-11-22"), day("2026-12-22", 1200)], "2026-12-22");
  expect(grid).toHaveLength(5);
  expect(grid[0][0]).toBe(10);
  expect(grid[4][2]).toBe(20);
});

test("a streak survives until the end of the next day", () => {
  const days = [day("2026-12-19"), day("2026-12-20", 0, 3), day("2026-12-21")];
  expect(streakDays(days, "2026-12-21")).toBe(3);
  expect(streakDays(days, "2026-12-22")).toBe(3);
  expect(streakDays(days, "2026-12-23")).toBe(0);
  expect(streakDays([], "2026-12-22")).toBe(0);
  expect(streakDays([day("2026-12-22", 30)], "2026-12-22")).toBe(0);
});
