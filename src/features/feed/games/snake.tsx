"use client";

import { CanvasGame } from "./canvas-game";
import { clamp, FRUITS, type Game, type Kit, roundRect, type Way } from "./engine";
import type { GameProps, Run } from "./list";
import type { Bank, Question } from "./bank";
import { sounds } from "./sounds";

const COLS = 11;
const ROWS = 13;
const QUESTIONS = 12;
const steps: Record<Way, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

interface Fruit {
  x: number;
  y: number;
  option: number;
  born: number;
  gone: number;
}

class Snake implements Game {
  /** Cells from the head to the tail. They are not wrapped, so that the way stays in one piece. */
  private cells: [number, number][] = Array.from({ length: 7 }, (_, i) => [5, 7 + i]);
  private way: Way = "up";
  private turns: Way[] = [];
  private part = 0;
  private grow = 0;
  private fruits: Fruit[] = [];
  private options: string[] = [];
  private asked = 0;
  private question!: Question;
  private list: Question[];
  private dizzy = 0;
  /** The answer was told after a mistake, so it is worth less. */
  private wasTold = false;
  private rest = 1.3;
  private mouth = 0;
  private cell = 30;
  private left = 0;
  private topY = 0;
  private cut: { x: number; y: number; age: number }[] = [];

  constructor(
    private kit: Kit,
    private bank: Bank,
    private run: Run,
  ) {
    this.list = bank.questions;
    this.next();
  }

  private next() {
    this.question = this.list[this.asked++];
    this.options = this.bank.options(this.question);
    this.run.ask(this.question.question);
    this.run.progress((this.asked - 1) / QUESTIONS);
    this.fruits = [];
    this.wasTold = false;
    const taken = new Set(this.cells.map((cell) => this.wrap(cell).join()));
    const [hx, hy] = this.wrap(this.cells[0]);
    this.options.forEach((_, option) => {
      // A quarter of the field for every fruit, so they never stand together.
      const quarter = [option % 2, option >> 1];
      for (let tries = 0; tries < 60; tries++) {
        const x = 1 + quarter[0] * 5 + Math.floor(Math.random() * 4);
        const y = 1 + quarter[1] * 6 + Math.floor(Math.random() * 5);
        const isClose = Math.abs(x - hx) + Math.abs(y - hy) < 3;
        const isAhead =
          tries < 40 && (this.way === "up" || this.way === "down" ? x === hx : y === hy);
        if (taken.has(`${x},${y}`) || isClose || isAhead) continue;
        this.fruits.push({ x, y, option, born: this.kit.time + option * 0.09, gone: 0 });
        return;
      }
      this.fruits.push({ x: 1 + quarter[0] * 8, y: 1 + quarter[1] * 10, option, born: 0, gone: 0 });
    });
  }

  private wrap([x, y]: [number, number]): [number, number] {
    return [((x % COLS) + COLS) % COLS, ((y % ROWS) + ROWS) % ROWS];
  }

  swipe(way: Way) {
    const last = this.turns.at(-1) ?? this.way;
    const isSide = (value: Way) => value === "left" || value === "right";
    if (isSide(way) === isSide(last) || this.turns.length > 1) return;
    this.turns.push(way);
    sounds.turn();
  }

  step(seconds: number) {
    this.dizzy = Math.max(0, this.dizzy - seconds);
    this.mouth = Math.max(0, this.mouth - seconds);
    for (const fruit of this.fruits) if (fruit.gone) fruit.gone += seconds;
    this.fruits = this.fruits.filter((fruit) => fruit.gone < 0.35);
    for (const bit of this.cut) bit.age += seconds;
    this.cut = this.cut.filter((bit) => bit.age < 0.6);
    if (this.rest > 0) {
      this.rest -= seconds;
      return;
    }
    if (this.run.isOver) return;
    this.part += seconds * Math.min(4.3 + this.asked * 0.16, 6.2);
    if (this.part < 1) return;
    this.part -= 1;
    this.forward();
  }

  private forward() {
    this.way = this.turns.shift() ?? this.way;
    const [dx, dy] = steps[this.way];
    const head: [number, number] = [this.cells[0][0] + dx, this.cells[0][1] + dy];
    const [x, y] = this.wrap(head);
    this.cells.unshift(head);
    if (this.grow > 0) this.grow--;
    else this.cells.pop();

    const bitten = this.cells.findIndex(
      (cell, i) => i > 3 && this.wrap(cell).join() === `${x},${y}`,
    );
    if (bitten > 0) {
      for (const cell of this.cells.slice(bitten)) {
        const [bx, by] = this.wrap(cell);
        this.cut.push({ x: bx, y: by, age: 0 });
      }
      this.cells = this.cells.slice(0, Math.max(5, bitten));
      this.dizzy = 0.9;
      this.kit.shake(12);
      this.kit.say("אאוץ', הזנב!", ...this.at(x, y), "#ff9aa8", 26);
      sounds.hit();
      this.run.wrong();
      return;
    }

    const fruit = this.fruits.find((item) => !item.gone && item.x === x && item.y === y);
    if (!fruit) return;
    const [sx, sy] = this.at(x, y);
    this.mouth = 0.25;
    if (this.options[fruit.option] === this.question.answer) {
      const points = this.run.right(this.wasTold ? 40 : 100);
      sounds.good(this.run.streak);
      this.kit.burst(sx, sy, 30, [FRUITS[fruit.option], "#ffffff", "#ffd34d"]);
      this.kit.say(`+${points}`, sx, sy - 20, "#ffd34d", 34);
      this.grow += 2;
      if (this.asked >= QUESTIONS) {
        this.run.progress(1);
        this.run.over();
        return;
      }
      this.next();
      this.rest = 0.55;
    } else {
      fruit.gone = 0.01;
      this.wasTold = true;
      this.dizzy = 0.8;
      this.kit.shake(12);
      this.kit.light("#ff2447");
      sounds.bad();
      this.run.wrong({ question: this.question.question, answer: this.question.answer });
    }
  }

  private at(x: number, y: number): [number, number] {
    return [this.left + (x + 0.5) * this.cell, this.topY + (y + 0.5) * this.cell];
  }

  /** A point on the way of the snake, `back` cells behind the head. Corners are round. */
  private along(back: number): [number, number] {
    const line = (value: number): [number, number] => {
      const from = clamp(value, 0, this.cells.length - 1);
      const i = Math.min(Math.floor(from), this.cells.length - 2);
      const t = from - i;
      const [a, b] = [this.cells[i], this.cells[i + 1]];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    };
    const at = back + 1 - this.part;
    const [a, b] = [line(at - 0.36), line(at + 0.36)];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }

  draw() {
    const { kit } = this;
    const c = kit.context;
    const legend = 128;
    const room = kit.height - kit.top - legend - 26;
    this.cell = Math.min((kit.width - 20) / COLS, room / ROWS);
    const [w, h] = [this.cell * COLS, this.cell * ROWS];
    this.left = (kit.width - w) / 2;
    this.topY = kit.top + 10 + Math.max(0, (room - h) / 2);

    // The field.
    c.save();
    c.fillStyle = "#2c6e2f";
    roundRect(c, this.left - 7, this.topY - 7, w + 14, h + 20, 20);
    c.fill();
    c.fillStyle = "#4b9d46";
    roundRect(c, this.left - 7, this.topY - 7, w + 14, h + 14, 20);
    c.fill();
    roundRect(c, this.left, this.topY, w, h, 14);
    c.clip();
    kit.sprite("back/lawn", this.left + w / 2, this.topY + h / 2, w);

    for (const bit of this.cut) {
      const [x, y] = this.at(bit.x, bit.y);
      const left = 1 - bit.age / 0.6;
      kit.sprite("game/snakebody", x, y - bit.age * 60, this.cell * left, { alpha: left });
    }

    for (const fruit of this.fruits) {
      const [x, y] = this.at(fruit.x, fruit.y);
      const age = kit.time - fruit.born;
      if (age < 0) continue;
      const pop = Math.min(1, age / 0.28);
      const grow = pop < 1 ? pop * (2.2 - 1.2 * pop) : 1;
      const size = this.cell * 1.62 * grow * (fruit.gone ? 1 - fruit.gone / 0.35 : 1);
      const bob = Math.sin(kit.time * 3 + fruit.option * 1.7) * this.cell * 0.07;
      kit.shadow(x, y + this.cell * 0.5, size * 0.6, 0.22);
      kit.sprite(`game/fruit${fruit.option}`, x, y + bob, size, {
        turn: Math.sin(kit.time * 2 + fruit.option) * 0.09,
      });
    }

    // The snake, from the tail. It is drawn again on the other side when it goes over an edge.
    const length = this.cells.length - 1;
    const copies = (x: number, y: number, paint: (x: number, y: number) => void) => {
      const [wx, wy] = [((x % COLS) + COLS) % COLS, ((y % ROWS) + ROWS) % ROWS];
      for (const ox of wx > COLS - 1.2 ? [0, -COLS] : [0])
        for (const oy of wy > ROWS - 1.2 ? [0, -ROWS] : [0]) paint(...this.at(wx + ox, wy + oy));
    };
    for (let back = length; back > 0.3; back -= 0.34) {
      const [x, y] = this.along(back);
      const thin = clamp((length - back) / 3, 0, 1);
      const size = this.cell * (0.62 + 0.52 * thin);
      copies(x, y, (px, py) => kit.sprite("game/snakebody", px, py, size));
    }
    const [hx, hy] = this.along(0);
    const [nx, ny] = this.along(0.4);
    const turn = Math.atan2(hy - ny, hx - nx) + Math.PI / 2;
    const [cx, cy] = this.wrap(this.cells[0]);
    const isClose = this.fruits.some(
      (fruit) => !fruit.gone && Math.abs(fruit.x - cx) + Math.abs(fruit.y - cy) <= 2,
    );
    const frame = this.mouth > 0 ? 0 : isClose ? 2 : Math.sin(kit.time * 2.4) > 0.75 ? 1 : 0;
    const blink = this.dizzy > 0 ? 0.55 + 0.45 * Math.sin(kit.time * 34) : 1;
    copies(hx, hy, (px, py) =>
      kit.sprite("game/snakehead", px, py, this.cell * (this.mouth > 0 ? 2.35 : 2.1), {
        frame,
        turn: turn + (this.dizzy > 0 ? Math.sin(kit.time * 22) * 0.35 : 0),
        alpha: blink,
      }),
    );
    c.restore();

    if (this.rest > 0 && this.asked === 1) {
      kit.text("מתחילים!", kit.width / 2, this.topY + h * 0.33, w, 44, {
        edge: "rgb(10 50 20 / 0.8)",
        weight: 900,
      });
    }

    // Which fruit is which answer.
    const [gap, cw] = [8, (w + 14 - 8) / 2];
    this.options.forEach((option, i) => {
      const x = kit.width / 2 + (i % 2 ? -1 : 1) * (cw / 2 + gap / 2);
      const y = this.topY + h + 24 + 28 + (i >> 1) * 60;
      kit.card("", x, y, cw, 52, { deep: FRUITS[i], round: 16 });
      kit.sprite(`game/fruit${i}`, x + cw / 2 - 25, y, 44);
      kit.text(option, x - 20, y, cw - 60, 17, { color: "#14142b", lines: 3, maxHeight: 48 });
    });
  }
}

const pictures = [
  "back/lawn",
  "game/snakehead",
  "game/snakebody",
  ...FRUITS.map((_, i) => `game/fruit${i}`),
];

export default function SnakeGame({ bank, run }: GameProps) {
  return (
    <CanvasGame
      label="נחש שאוכל תשובות. מכוונים אותו בהחלקה או בחיצים."
      pictures={pictures}
      create={(kit) => new Snake(kit, bank, run)}
    />
  );
}
