"use client";

import type { Bank, Question } from "./bank";
import { CanvasGame } from "./canvas-game";
import { clamp, type Game, type Kit, near, SPARKS, TONES } from "./engine";
import type { GameProps, Run } from "./list";
import { sounds } from "./sounds";

const FLOORS = 12;
/** The picture of a storey is 320 by 120, and the storey fills most of it. */
const FILLED = { w: 0.965, h: 0.52 };

interface Floor {
  /** The middle and the width, where 1 is the first storey. */
  x: number;
  width: number;
  /** Which part of the picture is left, after what was cut off. */
  from: number;
  tone: number;
  landed: number;
}
interface Bit extends Floor {
  y: number;
  vy: number;
  vx: number;
  turn: number;
}

class Tower implements Game {
  private list: Question[];
  private question!: Question;
  private options: string[] = [];
  private asked = 0;
  private floors: Floor[] = [{ x: 0, width: 1, from: 0, tone: 3, landed: 9 }];
  private bits: Bit[] = [];
  private state: "ask" | "swing" | "drop" | "told" = "ask";
  private swing = 0;
  private dropped = 0;
  private x = 0;
  private camera = 0;
  private picked: number | null = null;
  private wait = 0;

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
    this.options = this.bank.options(this.question, 3);
    this.run.ask(this.question.question);
    this.run.progress((this.asked - 1) / FLOORS);
    this.state = "ask";
    this.picked = null;
  }

  /** How wide the first storey is on the screen. */
  private get unit() {
    return Math.min(this.kit.width * 0.56, 300);
  }
  private get tall() {
    return ((this.unit * 120) / 320) * FILLED.h * 1.02;
  }
  private get base() {
    return this.kit.height - 78 - this.tall;
  }
  private get above() {
    return this.floors.at(-1)!;
  }
  private get hang() {
    // The next storey hangs this high over the last one.
    return Math.min(this.tall * 4, (this.base - this.kit.top) * 0.6);
  }

  private optionAt(i: number) {
    const h = 58;
    return { x: this.kit.width / 2, y: this.kit.top + 22 + i * (h + 9) + h / 2, h };
  }

  down(x: number, y: number) {
    if (this.run.isOver) return;
    if (this.state === "swing") {
      this.state = "drop";
      this.dropped = 0;
      sounds.swish();
      return;
    }
    if (this.state !== "ask") return;
    const i = [0, 1, 2].find((index) => Math.abs(y - this.optionAt(index).y) < 33);
    if (i === undefined) return;
    this.picked = i;
    if (this.options[i] === this.question.answer) {
      const points = this.run.right(80);
      sounds.good(this.run.streak);
      this.kit.say(`+${points}`, x, y - 30, "#ffd34d", 34);
      this.state = "swing";
      this.swing = Math.random() < 0.5 ? 0 : Math.PI;
      this.run.ask("עכשיו נגיעה, כדי להניח ישר");
    } else {
      sounds.bad();
      this.kit.shake(12);
      this.kit.light("#ff2447");
      this.run.wrong({ question: this.question.question, answer: this.question.answer });
      this.state = "told";
      this.wait = 1.7;
    }
  }

  step(seconds: number) {
    // The answers need the upper part of the screen, so the tower sinks when it gets there.
    const fits = Math.max(2, Math.floor((this.base - this.kit.top - 232) / this.tall));
    this.camera = near(this.camera, Math.max(0, this.floors.length - fits) * this.tall, 5, seconds);
    for (const floor of this.floors) floor.landed += seconds;
    for (const bit of this.bits) {
      bit.vy += 1500 * seconds;
      bit.y += bit.vy * seconds;
      bit.x += bit.vx * seconds;
      bit.turn += bit.vx * 3 * seconds;
    }
    this.bits = this.bits.filter((bit) => bit.y < this.kit.height * 1.5);
    if (this.state === "swing") {
      this.swing += seconds * (1.9 + this.floors.length * 0.11);
      this.x = Math.sin(this.swing) * 0.62;
    } else if (this.state === "drop") {
      this.dropped += seconds;
      if (900 * this.dropped ** 2 * 1.4 >= this.hang - this.tall) this.land();
    } else if (this.state === "told") {
      this.wait -= seconds;
      if (this.wait <= 0 && !this.run.isOver) this.goOn();
    }
  }

  private goOn() {
    if (this.asked >= FLOORS) {
      this.run.progress(1);
      this.run.over();
    } else this.next();
  }

  private land() {
    const { kit, run } = this;
    const below = this.above;
    const width = below.width;
    const off = this.x - below.x;
    const tone = this.floors.length % TONES.length;
    const y = this.base - (this.floors.length - 1) * this.tall + this.camera - this.tall;
    const middle = kit.width / 2 + below.x * this.unit;
    if (Math.abs(off) >= width * 0.93) {
      // It missed the tower.
      this.bits.push({
        x: this.x,
        width,
        from: below.from,
        tone,
        landed: 0,
        y,
        vy: 200,
        vx: off,
        turn: 0,
      });
      kit.say("אופס!", middle, y - 30, "#ff9aa8", 40);
      kit.shake(14);
      sounds.bad();
      run.wrong();
    } else if (Math.abs(off) < 0.045) {
      // As good as straight. The storey grows back a little.
      const wide = Math.min(1, width + 0.07);
      this.floors.push({ x: below.x, width: wide, from: (1 - wide) / 2, tone, landed: 0 });
      run.bonus(50);
      kit.burst(middle, y + this.tall, 40, SPARKS, 1.2);
      kit.say("מושלם! +50", middle, y - 24, "#ffd34d", 38);
      sounds.win();
    } else {
      const left = width - Math.abs(off);
      const x = below.x + off / 2;
      // The part that hangs over falls down.
      const cutFrom = off > 0 ? below.from + left : below.from;
      const keptFrom = off > 0 ? below.from : below.from - off;
      this.floors.push({ x, width: left, from: clamp(keptFrom, 0, 1 - left), tone, landed: 0 });
      this.bits.push({
        x: off > 0 ? x + left / 2 + off / 2 : x - left / 2 + off / 2,
        width: Math.abs(off),
        from: clamp(cutFrom, 0, 1 - Math.abs(off)),
        tone,
        landed: 0,
        y,
        vy: -60,
        vx: Math.sign(off) * 0.4,
        turn: 0,
      });
      kit.shake(7);
      kit.burst(middle, y + this.tall, 12, ["#ffffff", TONES[tone]], 0.7);
      sounds.hit();
    }
    this.state = "told";
    this.wait = 0.55;
    if (this.above.width < 0.12 && !run.isOver) {
      // Too narrow to build on: the crew widens it, for a heart.
      this.above.width = 0.5;
      this.above.from = 0.25;
      kit.say("הבסיס חוזק", middle, y - 40, "#ffffff", 26);
    }
  }

  draw() {
    const { kit, unit, tall } = this;
    const c = kit.context;
    // The higher the tower, the more of the sky.
    c.fillStyle = "#4a9df0";
    c.fillRect(0, 0, kit.width, kit.height);
    const sink = this.camera * 0.35;
    kit.cover("back/hills", 0, sink);
    const sky = c.createLinearGradient(0, 0, 0, Math.max(1, sink * 1.2));
    sky.addColorStop(0, "#2f6fd8");
    sky.addColorStop(1, "rgb(74 157 240 / 0)");
    c.fillStyle = sky;
    c.fillRect(0, 0, kit.width, sink * 1.2);
    kit.shadow(kit.width / 2, this.base + this.camera + tall, unit * 1.12, 0.35);

    const paint = (floor: Floor, x: number, y: number, squash = 0) => {
      // Only the part that is left of the picture.
      const w = unit;
      const left = x - (floor.width * w) / 2;
      c.save();
      c.beginPath();
      c.rect(left - 0.5, y - tall * 1.4, floor.width * w + 1, tall * 3);
      c.clip();
      kit.sprite(
        `game/block${floor.tone}`,
        left - floor.from * w + w / 2,
        y + tall / 2 + squash * 5,
        w / FILLED.w,
        {
          stretch: 1 - squash * 0.14,
        },
      );
      c.restore();
    };
    this.floors.forEach((floor, i) => {
      const y = this.base - i * tall + this.camera;
      if (y > kit.height + tall) return;
      const squash = floor.landed < 0.22 ? Math.sin((floor.landed / 0.22) * Math.PI) : 0;
      paint(floor, kit.width / 2 + floor.x * unit, y, squash);
    });
    for (const bit of this.bits) {
      c.save();
      const x = kit.width / 2 + bit.x * unit;
      c.translate(x, bit.y);
      c.rotate(bit.turn);
      paint(bit, 0, 0);
      c.restore();
    }

    if (this.state === "swing" || this.state === "drop") {
      const top = this.base - (this.floors.length - 1) * tall + this.camera;
      const fall = this.state === "drop" ? 900 * this.dropped ** 2 * 1.4 : 0;
      const y = top - this.hang + fall;
      const x = kit.width / 2 + this.x * unit;
      const tone = this.floors.length % TONES.length;
      if (this.state === "swing") {
        c.strokeStyle = "rgb(20 20 60 / 0.55)";
        c.lineWidth = 3;
        for (const side of [-0.4, 0.4]) {
          c.beginPath();
          c.moveTo(kit.width / 2 + this.x * unit * 0.5, kit.top - 20);
          c.lineTo(x + side * this.above.width * unit, y + tall * 0.1);
          c.stroke();
        }
        // Where it would come down.
        c.fillStyle = "rgb(255 255 255 / 0.2)";
        c.fillRect(
          x - (this.above.width * unit) / 2,
          y + tall,
          this.above.width * unit,
          Math.max(0, this.hang - tall),
        );
      }
      paint({ ...this.above, tone }, x, y);
    }

    if (
      this.state === "ask" ||
      (this.state === "told" && this.picked !== null && this.wait > 0.6)
    ) {
      const wide = Math.min(kit.width - 28, 440);
      this.options.forEach((option, i) => {
        const { x, y, h } = this.optionAt(i);
        const isTold = this.state === "told";
        const isRight = option === this.question.answer;
        const fill = !isTold
          ? "#ffffff"
          : isRight
            ? "#1fc77e"
            : i === this.picked
              ? "#ef3e58"
              : "#ffffff";
        c.globalAlpha = isTold && !isRight && i !== this.picked ? 0.5 : 1;
        kit.card(option, x, y, wide, h, {
          fill,
          color: fill === "#ffffff" ? "#14142b" : "#ffffff",
          size: 21,
          deep: "#3e63c9",
        });
        c.globalAlpha = 1;
      });
    }
    if (this.state === "swing" && this.floors.length === 1)
      kit.text("נוגעים בכל מקום כדי להניח", kit.width / 2, kit.top + 60, kit.width * 0.86, 25, {
        edge: "rgb(10 40 90 / 0.8)",
        weight: 900,
      });
    kit.text(`קומה ${this.floors.length}`, kit.width / 2, kit.height - 40, 160, 24, {
      edge: "rgb(10 30 80 / 0.7)",
      weight: 900,
    });
  }
}

export default function TowerGame({ bank, run }: GameProps) {
  return (
    <CanvasGame
      label="בונים מגדל. עונים נכון, ואז נוגעים כדי להניח את הקומה ישר."
      pictures={["back/hills", ...TONES.map((_, i) => `game/block${i}`)]}
      create={(kit) => new Tower(kit, bank, run)}
    />
  );
}
