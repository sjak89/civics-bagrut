import { describe, expect, it } from "vitest";

import { coast, FingerSpeed, resist, Spring } from "@/lib/motion";

function run(spring: Spring, goal: number, damping: number, seconds: number) {
  let most = -Infinity;
  for (let time = 0; time < seconds; time += 1 / 240) {
    spring.step(goal, 0.4, damping, 1 / 240);
    most = Math.max(most, spring.value);
  }
  return most;
}

describe("Spring", () => {
  it("comes to its goal without passing it when nothing threw it", () => {
    const spring = new Spring(0);
    expect(run(spring, 1, 1, 1.5)).toBeLessThanOrEqual(1.001);
    expect(spring.isAt(1)).toBe(true);
  });

  it("keeps its speed when the goal changes midway", () => {
    const spring = new Spring(0);
    run(spring, 1, 1, 0.1);
    const { speed } = spring;
    spring.step(0, 0.4, 1, 1 / 240);
    expect(speed).toBeGreaterThan(0);
    expect(spring.speed).toBeGreaterThan(0);
  });
});

describe("FingerSpeed", () => {
  it("measures the last moments, and forgets a finger that stopped", () => {
    const speed = new FingerSpeed();
    for (const time of [0, 16, 32, 48]) speed.add(time / 100, time);
    expect(speed.get(48)).toBeCloseTo(10);
    expect(speed.get(300)).toBe(0);
  });
});

describe("letting go", () => {
  it("goes further when it is thrown, in the direction of the throw", () => {
    expect(coast(0)).toBe(0);
    expect(coast(10)).toBeCloseTo(0.99);
    expect(coast(-10)).toBeCloseTo(-0.99);
  });

  it("follows less the further it is past an edge", () => {
    const [near, far] = [resist(10, 60), resist(100, 60)];
    expect(near / 10).toBeGreaterThan(far / 100);
    expect(resist(-10, 60)).toBeCloseTo(-near);
  });
});
