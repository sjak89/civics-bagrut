"use client";

import type { Bank, Question } from "./bank";
import { CanvasGame } from "./canvas-game";
import { clamp, type Game, type Kit, near, type Way } from "./engine";
import type { GameProps, Run } from "./list";
import { sounds } from "./sounds";

const QUESTIONS = 12;
/** How far the eye is behind the runner, in the same units as the way. */
const EYE = 6;
const FAR = 78;
const WAY = 76;
const JUMP = 0.62;
const LANES = [-1, 0, 1];

interface Thing {
  kind: "coin" | "barrier" | "gates";
  /** How far along the way it stands. */
  at: number;
  lane: number;
  high: number;
  isDone: boolean;
}

class Runner implements Game {
  private went = 0;
  private lane = 0;
  private x = 0;
  private air = 0;
  private hurt = 0;
  private boost = 0;
  private things: Thing[] = [];
  private asked = 0;
  private question!: Question;
  private options: string[] = [];
  private list: Question[];
  private pressed: number | null = null;

  constructor(
    private kit: Kit,
    private bank: Bank,
    private run: Run,
  ) {
    this.list = bank.questions;
    this.next(16);
  }

  private next(more = 0) {
    this.question = this.list[this.asked++];
    this.options = this.bank.options(this.question, 3);
    this.run.ask(this.question.question);
    this.run.progress((this.asked - 1) / QUESTIONS);
    const start = this.went + more;
    const add = (kind: Thing["kind"], at: number, lane: number, high = 0) =>
      this.things.push({ kind, at: start + at, lane, high, isDone: false });
    const lanes = this.bank.mix(LANES);
    // Coins lead around a barrier, and then over one.
    for (let i = 0; i < 6; i++) add("coin", 15 + i * 2.6, lanes[0]);
    add("barrier", 22, lanes[1]);
    if (this.asked > 2) add("barrier", 25, lanes[2]);
    const over = lanes[(this.asked + 1) % 3];
    add("barrier", 44, over);
    for (let i = 0; i < 5; i++)
      add("coin", 38.8 + i * 2.6, over, Math.sin((i / 4) * Math.PI) * 1.5);
    add("gates", WAY, 0);
  }

  swipe(way: Way) {
    if (way === "left") this.change(this.lane - 1);
    else if (way === "right") this.change(this.lane + 1);
    else if (way === "up" && this.air <= 0) {
      this.air = JUMP;
      sounds.jump();
    }
  }

  private change(lane: number) {
    const now = clamp(lane, -1, 1);
    if (now !== this.lane) sounds.swish();
    this.lane = now;
  }

  down(x: number, y: number) {
    this.pressed = y > this.kit.height - 104 ? x : null;
  }
  up(x: number) {
    // A tap on one of the answers goes to its lane.
    if (this.pressed !== null && Math.abs(x - this.pressed) < 14)
      this.change(clamp(Math.floor((x / this.kit.width) * 3) - 1, -1, 1));
    this.pressed = null;
  }

  step(seconds: number) {
    this.x = near(this.x, this.lane, 13, seconds);
    this.air = Math.max(0, this.air - seconds);
    this.hurt = Math.max(0, this.hurt - seconds);
    this.boost = Math.max(0, this.boost - seconds);
    if (this.run.isOver) return;
    const speed = Math.min(11.5 + this.asked * 0.45, 17) * (this.hurt > 0.9 ? 0.55 : 1);
    this.went += (speed + (this.boost > 0 ? 7 : 0)) * seconds;
    const feet = this.high();
    for (const thing of this.things) {
      if (thing.isDone || thing.at > this.went + 0.5) continue;
      if (thing.kind === "gates") {
        thing.isDone = true;
        this.pass();
        break;
      }
      if (Math.abs(thing.lane - this.x) > 0.5) {
        if (thing.at < this.went - 0.5) thing.isDone = true;
        continue;
      }
      thing.isDone = true;
      if (thing.kind === "coin") {
        if (Math.abs(thing.high - feet) > 1.1) continue;
        const [x, y] = this.place(thing.lane, 0, thing.high + 0.7);
        this.run.bonus(5);
        sounds.coin();
        this.kit.burst(x, y, 6, ["#ffd34d", "#fff2b0"], 0.5);
      } else if (feet < 0.7 && this.hurt <= 0) {
        this.hurt = 1.5;
        this.kit.shake(16);
        const [x, y] = this.place(this.x, 0, 2.6);
        this.kit.say("בום!", x, y, "#ff9aa8");
        sounds.hit();
        this.run.wrong();
      }
    }
    this.things = this.things.filter((thing) => thing.at > this.went - 5);
  }

  private pass() {
    const [x, y] = this.place(this.lane, 0, 2.4);
    if (this.options[this.lane + 1] === this.question.answer) {
      const points = this.run.right();
      this.boost = 0.7;
      sounds.good(this.run.streak);
      this.kit.burst(x, y, 40);
      this.kit.light("#5ff0b0");
      this.kit.say(`+${points}`, x, y - 30, "#ffd34d", 40);
    } else {
      this.hurt = 1.5;
      this.kit.shake(14);
      this.kit.light("#ff2447");
      sounds.bad();
      this.run.wrong({ question: this.question.question, answer: this.question.answer });
    }
    if (this.asked >= QUESTIONS) {
      this.run.progress(1);
      this.run.over();
    } else if (!this.run.isOver) this.next();
  }

  private high() {
    const t = 1 - this.air / JUMP;
    return this.air > 0 ? 2.1 * 4 * t * (1 - t) : 0;
  }

  private get horizon() {
    return this.kit.height * 0.545;
  }
  private get ground() {
    return this.kit.height - 128;
  }
  /** Where a point of the way is on the screen, and how large things are there. */
  private place(lane: number, far: number, high = 0): [number, number, number] {
    const size = EYE / Math.max(EYE + far, 0.6);
    const unit = Math.min(this.kit.width * 0.31, 170);
    return [
      this.kit.width / 2 + lane * unit * size,
      this.horizon + (this.ground - this.horizon) * size - high * unit * 0.62 * size,
      size,
    ];
  }

  draw() {
    const { kit } = this;
    const c = kit.context;
    kit.cover("back/road", 0, Math.sin(this.went * 0.9) * 1.5);
    this.drawRoad();

    const unit = Math.min(kit.width * 0.31, 170);
    type Drawn = { far: number; paint: () => void };
    const drawn: Drawn[] = [];
    // Columns at both sides show how fast the way goes by.
    const gap = 15;
    for (let i = 0; i < 6; i++) {
      const far = (i + 1) * gap - (this.went % gap) - 3;
      for (const side of [-2.15, 2.15])
        drawn.push({
          far,
          paint: () => {
            const [x, y, size] = this.place(side, far);
            kit.sprite("game/column", x, y + 4, unit * 0.78 * size, {
              anchor: [0.5, 1],
              alpha: clamp((FAR - far) / 14, 0, 1),
            });
          },
        });
    }
    for (const thing of this.things) {
      const far = thing.at - this.went;
      if (far > FAR || far < -4 || (thing.isDone && thing.kind === "coin")) continue;
      const alpha = clamp((FAR - far) / 10, 0, 1);
      drawn.push({ far, paint: () => this.drawThing(thing, far, alpha, unit) });
    }
    drawn.push({ far: 0, paint: () => this.drawRunner(unit) });
    drawn.sort((a, b) => b.far - a.far).forEach((item) => item.paint());

    // The answers, each under its own lane.
    const w = (kit.width - 28) / 3;
    this.options.forEach((option, i) => {
      const isOn = i === this.lane + 1;
      kit.card(option, 14 + w * (i + 0.5), kit.height - 58 - (isOn ? 5 : 0), w - 8, 78, {
        fill: isOn ? "#ffd34d" : "#ffffff",
        size: 17,
        lines: 4,
      });
    });
  }

  private drawRoad() {
    const { kit } = this;
    const c = kit.context;
    const strip = (from: number, to: number, a: number, b: number, color: string) => {
      const [x1, y1] = this.place(from, a);
      const [x2] = this.place(to, a);
      const [x3, y3] = this.place(to, b);
      const [x4] = this.place(from, b);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y1);
      c.lineTo(x3, y3);
      c.lineTo(x4, y3);
      c.fill();
    };
    const near = -EYE * 0.62;
    // The meadow gets lighter and darker, the kerb is red and white, and the lines are broken.
    const long = 5;
    const first = Math.ceil(FAR / long) + 1;
    const moved = this.went % (long * 2);
    for (let i = first; i >= -1; i--) {
      const a = Math.max(i * long - moved, near);
      const b = Math.min((i + 1) * long - moved, FAR * 1.6);
      if (b <= near) continue;
      if (i % 2 === 0) strip(-9, 9, a, b, "rgb(255 255 255 / 0.09)");
    }
    strip(-1.62, 1.62, near, FAR * 2.2, "#5b628f");
    strip(-1.5, 1.5, near, FAR * 2.2, "#4b5180");
    for (let i = first * 2; i >= -2; i--) {
      const a = Math.max((i * long) / 2 - moved, near);
      const b = ((i + 1) * long) / 2 - moved;
      if (b <= near || a > FAR) continue;
      const color = i % 2 === 0 ? "#ff5d6c" : "#ffffff";
      strip(-1.66, -1.52, a, b, color);
      strip(1.52, 1.66, a, b, color);
      if (i % 2 === 0) {
        strip(-0.525, -0.475, a, b, "rgb(255 255 255 / 0.75)");
        strip(0.475, 0.525, a, b, "rgb(255 255 255 / 0.75)");
      }
    }
  }

  private drawThing(thing: Thing, far: number, alpha: number, unit: number) {
    const { kit } = this;
    if (thing.kind === "gates") {
      LANES.forEach((lane, i) => {
        const [x, y, size] = this.place(lane, far);
        const isPassed = thing.isDone;
        const width = unit * 1.06 * size;
        kit.sprite("game/gate", x, y + 3 * size, width, {
          anchor: [0.5, 0.96],
          alpha: isPassed ? alpha * 0.5 : alpha,
        });
        if (size > 0.24)
          kit.text(
            thing.isDone ? "" : this.options[i],
            x,
            y - width * 0.905,
            width * 0.74,
            22 * size * (unit / 120),
            {
              color: "#1b1b3c",
              lines: 3,
              maxHeight: width * 0.31,
            },
          );
      });
      return;
    }
    const [x, y, size] = this.place(
      thing.lane,
      far,
      thing.high + (thing.kind === "coin" ? 0.62 : 0),
    );
    if (thing.kind === "coin") {
      const [, ground] = this.place(thing.lane, far);
      kit.shadow(x, ground, unit * 0.3 * size, 0.24 * alpha);
      kit.sprite("game/coin", x, y, unit * 0.42 * size, { frame: kit.time * 14 + thing.at, alpha });
    } else {
      kit.shadow(x, y, unit * 0.85 * size, 0.3 * alpha);
      kit.sprite("game/barrier", x, y + 6 * size, unit * 0.86 * size, {
        anchor: [0.5, 0.93],
        alpha,
      });
    }
  }

  private drawRunner(unit: number) {
    const { kit } = this;
    const high = this.high();
    const [gx, gy] = this.place(this.x, 0);
    const [x, y] = this.place(this.x, 0, high);
    kit.shadow(gx, gy + 2, unit * (0.62 - high * 0.12), 0.35);
    const blink = this.hurt > 0 && Math.sin(kit.time * 40) > 0.2 ? 0.35 : 1;
    kit.sprite("game/runner", x, y + unit * 0.07, unit * 0.98, {
      frame: this.air > 0 ? 12 : (this.went * 1.35) % 12,
      anchor: [0.5, 0.95],
      turn: (this.lane - this.x) * 0.3,
      alpha: blink,
    });
  }
}

export default function RunnerGame({ bank, run }: GameProps) {
  return (
    <CanvasGame
      label="ריצה במסלולים. עוברים בשער של התשובה הנכונה, עם החלקה או עם החיצים."
      pictures={[
        "back/road",
        "game/column",
        "game/gate",
        "game/coin",
        "game/barrier",
        "game/runner",
      ]}
      create={(kit) => new Runner(kit, bank, run)}
    />
  );
}
