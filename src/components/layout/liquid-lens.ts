import { animate, movesLess, Spring } from "@/lib/motion";

/**
 * The drop of glass on the navigation bar. It writes three numbers on the bar, and globals.css
 * draws them: the item it is over (1.5 is between two), how far it is lifted, and its stretch.
 * It can be caught or sent elsewhere at any moment, and goes on from where it is.
 */
export class LiquidLens {
  private at: Spring;
  private lift = new Spring(0);
  private goal: number;
  private state: "resting" | "held" | "sliding" = "resting";
  /** Only a drop that was thrown passes its place a little. */
  private thrown = false;
  private stopFrames: (() => void) | null = null;

  constructor(
    private bar: HTMLElement,
    place: number,
  ) {
    this.at = new Spring(place);
    this.goal = place;
    this.draw();
  }

  /** Where the drop is now, also in the middle of its way. */
  get place() {
    return this.at.value;
  }

  /** The finger is down: the drop rises and comes to it. */
  hold(place: number) {
    this.state = "held";
    this.goal = place;
    this.run();
  }

  /** The finger moves, and the drop stays under it. */
  slide(place: number) {
    this.state = "sliding";
    this.goal = place;
    this.run();
  }

  /** The finger is up, or the page changed. After a slide the drop leaves at the finger's speed. */
  settle(place: number, speed = 0) {
    this.state = "resting";
    this.thrown = Math.abs(speed) > 1;
    if (this.thrown) this.at.speed = Math.max(-14, Math.min(speed, 14));
    this.goal = place;
    this.run();
  }

  /** Without a way between, for a page that has no item on the bar. */
  jump(place: number) {
    this.state = "resting";
    this.goal = place;
    this.rest();
  }

  stop() {
    this.stopFrames?.();
    this.stopFrames = null;
  }

  private rest() {
    this.at.stopAt(this.goal);
    this.lift.stopAt(0);
    this.draw();
  }

  private run() {
    if (movesLess()) return this.rest();
    this.stopFrames ??= animate(
      (seconds) => this.step(seconds),
      () => {
        const isDone = this.state === "resting" && this.at.isAt(this.goal) && this.lift.isAt(0);
        if (isDone) {
          this.stopFrames = null;
          this.rest();
        } else {
          this.draw();
        }
        return !isDone;
      },
    );
  }

  private step(seconds: number) {
    if (this.state === "sliding") this.at.step(this.goal, 0.11, 1, seconds);
    else if (this.state === "held") this.at.step(this.goal, 0.26, 1, seconds);
    else this.at.step(this.goal, 0.4, this.thrown ? 0.76 : 1, seconds);
    const lifted = this.state === "resting" ? 0 : 1;
    this.lift.step(lifted, lifted ? 0.24 : 0.42, lifted ? 0.8 : 1, seconds);
  }

  private draw() {
    const { style } = this.bar;
    style.setProperty("--place", this.at.value.toFixed(4));
    style.setProperty("--lift", this.lift.value.toFixed(4));
    style.setProperty("--stretch", Math.min(Math.abs(this.at.speed) * 0.022, 0.26).toFixed(4));
  }
}
