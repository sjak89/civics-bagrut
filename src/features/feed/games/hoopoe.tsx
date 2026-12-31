"use client";

import type { Bank, Question } from "./bank";
import { CanvasGame } from "./canvas-game";
import { clamp, type Game, type Kit, near } from "./engine";
import type { GameProps, Run } from "./list";
import { sounds } from "./sounds";

const QUESTIONS = 12;

interface Wall {
  x: number;
  options: [string, string];
  question: Question;
  /** Where the middle of each opening is, as a part of the field. */
  holes: [number, number];
  passed: -1 | 0 | 1;
  isDone: boolean;
}

class Hoopoe implements Game {
  private y = 0.4;
  private speed = 0;
  private turn = 0;
  private walls: Wall[] = [];
  private list: Question[];
  private asked = 0;
  private hurt = 0;
  private isFlying = false;
  private flap = 9;
  private went = 0;
  private feathers: { x: number; y: number; age: number; turn: number }[] = [];

  constructor(
    private kit: Kit,
    private bank: Bank,
    private run: Run,
  ) {
    this.list = bank.questions.filter(({ answer }) => answer.length < 30);
    this.add(kit.width * 1.25);
  }

  private add(x: number) {
    const question = this.list[this.asked++];
    const options = this.bank.options(question, 2) as [string, string];
    const tilt = (Math.random() - 0.5) * 0.12;
    this.walls.push({
      x,
      options,
      question,
      holes: [0.25 + tilt, 0.72 + tilt],
      passed: -1,
      isDone: false,
    });
    if (this.walls.length === 1) this.run.ask(question.question);
  }

  private get next() {
    return this.walls.find((wall) => !wall.isDone);
  }
  private get high() {
    return this.kit.height - this.kit.top;
  }
  private get birdX() {
    return Math.min(this.kit.width * 0.26, 150);
  }
  private get hole() {
    return clamp(this.high * 0.29, 128, 210);
  }
  private get thick() {
    return Math.min(this.kit.width * 0.2, 92);
  }

  down() {
    if (this.run.isOver) return;
    this.isFlying = true;
    this.speed = -this.high * 0.68;
    this.flap = 0;
    sounds.flap();
  }

  step(seconds: number) {
    const { kit, run } = this;
    this.flap += seconds;
    this.hurt = Math.max(0, this.hurt - seconds);
    for (const feather of this.feathers) {
      feather.age += seconds;
      feather.y += 70 * seconds;
      feather.x -= 60 * seconds;
    }
    this.feathers = this.feathers.filter((feather) => feather.age < 1.2);
    if (!this.isFlying) {
      this.y = 0.45 + Math.sin(kit.time * 3) * 0.02;
      this.went += 40 * seconds;
      return;
    }
    this.speed += this.high * 2.15 * seconds;
    this.speed = Math.min(this.speed, this.high * 0.95);
    this.y += (this.speed / this.high) * seconds;
    if (this.y < 0.05) {
      this.y = 0.05;
      this.speed = 0;
    }
    if (this.y > 0.95) {
      // The meadow is soft.
      this.y = 0.95;
      this.speed = -this.high * 0.6;
      sounds.jump();
    }
    this.turn = near(this.turn, clamp(this.speed / this.high, -0.6, 0.9) * 0.65, 9, seconds);
    if (run.isOver) return;
    const pace = Math.min(kit.width, 520) * Math.min(0.33 + this.asked * 0.009, 0.44);
    this.went += pace * seconds;
    for (const wall of this.walls) wall.x -= pace * seconds;

    const wall = this.next;
    if (wall) {
      const by = this.y * this.high;
      const inside = Math.abs(wall.x - this.birdX) < this.thick / 2 + 16;
      if (inside && this.hurt <= 0 && wall.passed < 0) {
        const hit = wall.holes.findIndex(
          (hole) => Math.abs(by - hole * this.high) < this.hole / 2 - 12,
        );
        if (hit < 0 && Math.abs(wall.x - this.birdX) < this.thick / 2 + 8) this.crash();
      }
      if (wall.x < this.birdX && wall.passed < 0) {
        const at =
          Math.abs(by / this.high - wall.holes[0]) < Math.abs(by / this.high - wall.holes[1])
            ? 0
            : 1;
        wall.passed = at;
        wall.isDone = true;
        this.answer(wall, at);
      }
    }
    this.walls = this.walls.filter((item) => item.x > -this.thick * 2.4);
    if (this.asked < QUESTIONS && this.walls.at(-1)!.x < kit.width * 0.42)
      this.add(kit.width * 1.42);
  }

  private crash() {
    this.hurt = 1.6;
    this.speed = -this.high * 0.45;
    this.kit.shake(14);
    sounds.hit();
    for (let i = 0; i < 5; i++)
      this.feathers.push({
        x: this.birdX + (Math.random() - 0.5) * 50,
        y: this.kit.top + this.y * this.high + (Math.random() - 0.5) * 40,
        age: Math.random() * 0.3,
        turn: Math.random() * 6,
      });
    this.run.wrong();
  }

  private answer(wall: Wall, at: 0 | 1) {
    const { kit, run } = this;
    const [x, y] = [this.birdX, kit.top + this.y * this.high];
    if (wall.options[at] === wall.question.answer) {
      const points = run.right();
      sounds.good(run.streak);
      kit.burst(x + 20, y, 34);
      kit.say(`+${points}`, x + 30, y - 46, "#ffd34d", 36);
    } else {
      kit.light("#ff2447");
      kit.shake(10);
      sounds.bad();
      run.wrong({ question: wall.question.question, answer: wall.question.answer });
    }
    const next = this.next;
    const done = this.asked - this.walls.filter((item) => !item.isDone).length;
    run.progress(done / QUESTIONS);
    if (next) run.ask(next.question.question);
    else if (this.asked >= QUESTIONS) run.over();
    else {
      this.add(kit.width * 1.2);
      run.ask(this.next!.question.question);
    }
  }

  draw() {
    const { kit } = this;
    const c = kit.context;
    // Two copies of the hills go by slowly.
    const width = Math.max(kit.width, kit.height * 0.5625);
    const slide = (this.went * 0.16) % (width * 2);
    for (const i of [0, 1, 2]) {
      c.save();
      c.translate(i * width - slide + (kit.width - width) / 2 + width / 2, kit.height / 2);
      // Every second one is turned around, so that the edges meet.
      if (i % 2) c.scale(-1, 1);
      kit.sprite("back/hills", 0, 0, width + 1);
      c.restore();
    }

    for (const wall of this.walls) this.drawWall(wall);

    for (const feather of this.feathers) {
      c.save();
      c.globalAlpha = 1 - feather.age / 1.2;
      c.translate(feather.x, feather.y);
      c.rotate(feather.turn + feather.age * 4);
      c.fillStyle = "#ffb27a";
      c.beginPath();
      c.ellipse(0, 0, 9, 3.5, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    const y = kit.top + this.y * this.high;
    const size = clamp(this.high * 0.22, 96, 150);
    const beat = this.flap < 0.42 ? (this.flap / 0.42) * 8 : (kit.time * 9) % 8;
    kit.sprite("game/hoopoe", this.birdX, y, size, {
      frame: beat,
      turn: this.turn,
      alpha: this.hurt > 0 && Math.sin(kit.time * 40) > 0 ? 0.4 : 1,
    });
    if (!this.isFlying) {
      kit.text("נוגעים כדי לעוף", kit.width / 2, y + 96, kit.width * 0.8, 27, {
        edge: "rgb(10 30 80 / 0.75)",
        weight: 900,
      });
    }
  }

  private drawWall(wall: Wall) {
    const { kit } = this;
    const c = kit.context;
    const { x } = wall;
    const [top, high, hole, thick] = [kit.top, this.high, this.hole, this.thick];
    const [a, b] = wall.holes.map((value) => top + value * high);
    const width = thick * 1.72;
    const piece = (from: number, to: number, isDown: boolean) => {
      c.save();
      c.beginPath();
      c.rect(x - width, from, width * 2, to - from);
      c.clip();
      // The head of the column is at the opening. A long wall takes more than one piece.
      const tall = width * 3;
      const start = isDown ? to : from;
      for (let done = tall - 14; done < to - from; done += tall * 0.8) {
        const at = isDown ? start - done : start + done;
        c.save();
        c.beginPath();
        c.rect(x - width, isDown ? from : at + 10, width * 2, isDown ? at - from - 10 : to - at);
        c.clip();
        kit.sprite("game/column", x, isDown ? at + tall * 0.2 : at - tall * 0.2, width, {
          anchor: [0.5, 0],
          turn: isDown ? Math.PI : 0,
        });
        c.restore();
      }
      kit.sprite("game/column", x, start, width, {
        anchor: [0.5, 0.012],
        turn: isDown ? Math.PI : 0,
      });
      c.restore();
    };
    piece(-30, a - hole / 2, true);
    const middle = (a + b) / 2;
    piece(a + hole / 2, middle, false);
    piece(middle, b - hole / 2, true);
    piece(b + hole / 2, kit.height + 30, false);
    [a, b].forEach((y, i) => {
      const isPassed = wall.passed === i;
      if (isPassed) return;
      const w = Math.min(kit.width * 0.4, 190);
      kit.card(wall.options[i], x, y, w, Math.min(hole * 0.52, 78), {
        size: 19,
        lines: 3,
        edge: "#3e7bfa",
      });
    });
  }
}

export default function HoopoeGame({ bank, run }: GameProps) {
  return (
    <CanvasGame
      label="דוכיפת שעפה דרך התשובה הנכונה. כל נגיעה או רווח הם נפנוף."
      pictures={["back/hills", "game/hoopoe", "game/column"]}
      create={(kit) => new Hoopoe(kit, bank, run)}
    />
  );
}
