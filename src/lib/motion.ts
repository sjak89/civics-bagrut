/** A value that is pulled to its goal and keeps the speed it already has, so it can turn midway. */
export class Spring {
  speed = 0;
  constructor(public value: number) {}

  /** `response` is about how many seconds the way takes. Under 1, `damping` passes the goal a little. */
  step(goal: number, response: number, damping: number, seconds: number) {
    const pull = (2 * Math.PI) / response;
    this.speed += (pull * pull * (goal - this.value) - 2 * damping * pull * this.speed) * seconds;
    this.value += this.speed * seconds;
  }

  isAt(goal: number, near = 0.001) {
    return Math.abs(goal - this.value) < near && Math.abs(this.speed) < near * 10;
  }

  stopAt(goal: number) {
    this.value = goal;
    this.speed = 0;
  }
}

const STEP = 1 / 240;

/** Calls `step` with short, even pieces of the time since the last frame, until it returns false. */
export function animate(step: (seconds: number) => void, draw: () => boolean) {
  let last = performance.now();
  let frame = requestAnimationFrame(function tick(now) {
    // A frame that came late is not made up for, so nothing jumps.
    let left = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    for (; left > 0; left -= STEP) step(Math.min(left, STEP));
    if (draw()) frame = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(frame);
}

/** The speed of a finger, from its last moments only: a finger that stopped before it left has none. */
export class FingerSpeed {
  private points: { at: number; time: number }[] = [];

  add(at: number, time: number) {
    this.points = [...this.points.filter((point) => time - point.time < 80), { at, time }];
  }

  /** In units for a second. */
  get(time: number) {
    const recent = this.points.filter((point) => time - point.time < 80);
    const [first, last] = [recent[0], recent[recent.length - 1]];
    if (!first || last.time - first.time < 8) return 0;
    return ((last.at - first.at) / (last.time - first.time)) * 1000;
  }
}

/** How much further something goes when it is let go at this speed, like a page that was scrolled. */
export function coast(speed: number) {
  const slowing = 0.99;
  return ((speed / 1000) * slowing) / (1 - slowing);
}

/** Past an edge a thing follows the finger less and less. `size` is about how far it can go. */
export function resist(over: number, size: number) {
  return (over * size * 0.55) / (size + 0.55 * Math.abs(over));
}

export function movesLess() {
  return (
    document.documentElement.dataset.reduceMotion === "true" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
