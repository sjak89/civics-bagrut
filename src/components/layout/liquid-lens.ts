/** A value that is pulled to its goal and keeps the speed it already has. */
class Spring {
  speed = 0;
  constructor(public value: number) {}

  /** `response` is about how many seconds the way takes. Under 1, `damping` passes the goal a little. */
  step(goal: number, response: number, damping: number, seconds: number) {
    const pull = (2 * Math.PI) / response;
    this.speed += (pull * pull * (goal - this.value) - 2 * damping * pull * this.speed) * seconds;
    this.value += this.speed * seconds;
  }

  isAt(goal: number) {
    return Math.abs(goal - this.value) < 0.001 && Math.abs(this.speed) < 0.01;
  }

  stopAt(goal: number) {
    this.value = goal;
    this.speed = 0;
  }
}

const STEP = 1 / 240;

/**
 * The drop of glass on the navigation bar. It writes three numbers on the bar, and globals.css
 * draws them: the item it is over (1.5 is between two), how far it is lifted, and its stretch.
 * It can be caught or sent elsewhere at any moment, and goes on from where it is.
 */
export class LiquidLens {
  private place: Spring;
  private lift = new Spring(0);
  private goal: number;
  private held = false;
  private frame = 0;
  private last = 0;

  constructor(
    private bar: HTMLElement,
    place: number,
  ) {
    this.place = new Spring(place);
    this.goal = place;
    this.draw();
  }

  /** The finger is down: the drop rises and comes to it. */
  hold(place: number) {
    this.held = true;
    this.goal = place;
    this.run();
  }

  /** The finger is up, or the page changed. */
  settle(place: number) {
    this.held = false;
    this.goal = place;
    this.run();
  }

  /** Without a way between, for a page that has no item on the bar. */
  jump(place: number) {
    this.held = false;
    this.goal = place;
    this.place.stopAt(place);
    this.lift.stopAt(0);
    this.draw();
  }

  /** Where a throw at the present speed would end. */
  get landing() {
    return this.goal + this.place.speed * 0.04;
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private run() {
    if (movesLess()) {
      this.place.stopAt(this.goal);
      this.lift.stopAt(0);
      this.draw();
      return;
    }
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    const lifted = this.held ? 1 : 0;
    // A frame that came late is not made up for, so the drop never jumps.
    let left = Math.min((now - this.last) / 1000, 1 / 20);
    this.last = now;
    for (; left > 0; left -= STEP) {
      const step = Math.min(left, STEP);
      this.place.step(this.goal, this.held ? 0.24 : 0.42, this.held ? 0.86 : 0.74, step);
      this.lift.step(lifted, lifted ? 0.26 : 0.5, 0.7, step);
    }
    if (!this.held && this.place.isAt(this.goal) && this.lift.isAt(0)) {
      this.place.stopAt(this.goal);
      this.lift.stopAt(0);
      this.frame = 0;
    } else {
      this.frame = requestAnimationFrame(this.tick);
    }
    this.draw();
  };

  private draw() {
    const { style } = this.bar;
    style.setProperty("--place", this.place.value.toFixed(4));
    style.setProperty("--lift", this.lift.value.toFixed(4));
    style.setProperty("--stretch", Math.min(Math.abs(this.place.speed) * 0.022, 0.26).toFixed(4));
  }
}

function movesLess() {
  return (
    document.documentElement.dataset.reduceMotion === "true" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
