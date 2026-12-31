"use client";

import type { Bank } from "./bank";
import { CanvasGame } from "./canvas-game";
import { between, clamp, type Game, type Kit, TONES } from "./engine";
import type { GameProps, Run } from "./list";
import { type Item, Sorting } from "./sorting";
import { sounds } from "./sounds";

interface Flying {
  item: Item | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  tone: number;
  size: number;
}

interface Half extends Flying {
  side: -1 | 1;
  angle: number;
  age: number;
}

const FALL = 560;

class Slice implements Game {
  private sorting: Sorting;
  private flying: Flying[] = [];
  private halves: Half[] = [];
  private trail: { x: number; y: number; age: number }[] = [];
  private isDown = false;
  private wait = 1.5;
  private banner = 1.9;
  private made = 0;
  private cutNow = 0;
  private lastCut = 9;
  private bang: { x: number; y: number; age: number } | null = null;

  constructor(
    private kit: Kit,
    bank: Bank,
    private run: Run,
  ) {
    this.sorting = new Sorting(bank, 5);
    run.ask(`חתכו: ${this.sorting.title}`);
  }

  private get size() {
    return clamp(this.kit.width * 0.42, 140, 210);
  }

  private throwUp(isBomb: boolean, place: number) {
    const { kit } = this;
    const high = kit.height - kit.top;
    // The way up ends in the upper part of the screen.
    const rise = high * between(0.66, 0.84);
    const x = kit.width * place;
    this.flying.push({
      item: isBomb ? null : this.sorting.next(),
      x,
      y: kit.height + 60,
      vx: between(-14, 14),
      vy: -Math.sqrt(2 * FALL * (rise + 60)),
      turn: between(-0.12, 0.12),
      spin: isBomb ? between(-2, 2) : between(-0.13, 0.13),
      tone: this.made++ % TONES.length,
      size: isBomb ? this.size * 0.62 : this.size,
    });
    sounds.swish();
  }

  /** Two tiles never cross on their way, because one swipe would cut both. */
  private freePlaces() {
    const { width, height } = this.kit;
    const free = [0.25, 0.75].filter(
      (place) =>
        !this.flying.some(
          ({ item, x, y }) => item && y < height && Math.abs(x - width * place) < width * 0.25,
        ),
    );
    return Math.random() < 0.5 ? free : free.reverse();
  }

  step(seconds: number) {
    this.banner = Math.max(0, this.banner - seconds);
    this.lastCut += seconds;
    if (this.bang) {
      this.bang.age += seconds;
      if (this.bang.age > 0.6) this.bang = null;
    }
    for (const point of this.trail) point.age += seconds;
    this.trail = this.trail.filter((point) => point.age < 0.16);
    for (const thing of [...this.flying, ...this.halves]) {
      thing.vy += FALL * seconds;
      thing.x += thing.vx * seconds;
      thing.y += thing.vy * seconds;
      thing.turn += thing.spin * seconds;
    }
    for (const half of this.halves) half.age += seconds;
    this.halves = this.halves.filter((half) => half.y < this.kit.height + 140);
    this.flying = this.flying.filter((thing) => thing.vy < 0 || thing.y < this.kit.height + 90);
    if (this.run.isOver) return;
    this.wait -= seconds;
    if (this.wait <= 0 && !this.sorting.isEmpty) {
      const { round } = this.sorting;
      const count = Math.random() < 0.45 + round * 0.1 ? 2 : 1;
      const places = this.freePlaces().slice(0, count);
      for (const place of places)
        if (!this.sorting.isEmpty) this.throwUp(false, place + between(-0.02, 0.02));
      if (places.length > 0 && Math.random() < 0.16 + round * 0.05)
        this.throwUp(true, between(0.4, 0.6));
      this.wait = places.length > 0 ? between(1.35, 1.75) - round * 0.1 : 0.1;
    }
    this.run.progress(this.sorting.share);
    if (this.sorting.isEmpty && this.flying.length === 0) {
      if (this.sorting.isLast) this.run.over();
      else {
        this.sorting.nextRound();
        this.run.ask(`חתכו: ${this.sorting.title}`);
        this.banner = 1.9;
        this.wait = 1.2;
      }
    }
  }

  down(x: number, y: number) {
    this.isDown = true;
    this.cutNow = 0;
    this.trail = [{ x, y, age: 0 }];
  }
  up() {
    this.isDown = false;
  }
  move(x: number, y: number) {
    if (!this.isDown) return;
    const last = this.trail.at(-1) ?? { x, y };
    this.trail.push({ x, y, age: 0 });
    if (this.run.isOver || Math.hypot(x - last.x, y - last.y) < 3) return;
    for (const thing of [...this.flying])
      if (this.crosses(thing, last, { x, y })) this.cut(thing, last, { x, y });
  }

  /** Whether the finger went through a tile. It is looked at as the tile stands, turned. */
  private crosses(thing: Flying, from: { x: number; y: number }, to: { x: number; y: number }) {
    const turned = ({ x, y }: { x: number; y: number }) => {
      const [dx, dy] = [x - thing.x, y - thing.y];
      const [cos, sin] = [Math.cos(-thing.turn), Math.sin(-thing.turn)];
      return [dx * cos - dy * sin, dx * sin + dy * cos];
    };
    const [a, b] = [turned(from), turned(to)];
    const [w, h] = thing.item
      ? [thing.size * 0.45, thing.size * 0.2]
      : [thing.size * 0.36, thing.size * 0.36];
    for (let i = 0; i <= 8; i++) {
      const [x, y] = [a[0] + ((b[0] - a[0]) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8];
      if (Math.abs(x) < w && Math.abs(y) < h) return true;
    }
    return false;
  }

  private cut(thing: Flying, from: { x: number; y: number }, to: { x: number; y: number }) {
    const { kit, run } = this;
    this.flying.splice(this.flying.indexOf(thing), 1);
    if (!thing.item) {
      this.bang = { x: thing.x, y: thing.y, age: 0 };
      kit.burst(thing.x, thing.y, 46, ["#ff8a3d", "#ffd34d", "#3a3a55", "#ffffff"], 1.5);
      kit.shake(26);
      kit.light("#ffffff");
      kit.say("בום!", thing.x, thing.y, "#ff9a5a", 44);
      sounds.hit();
      run.wrong();
      return;
    }
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    for (const side of [-1, 1] as const)
      this.halves.push({
        ...thing,
        side,
        angle: angle - thing.turn,
        vx: thing.vx + Math.sin(-angle) * side * 120,
        vy: Math.min(thing.vy, 0) * 0.3 + Math.cos(angle) * side * 90 - 60,
        spin: side * between(0.8, 2),
        age: 0,
      });
    if (thing.item.belongs) {
      this.cutNow++;
      this.lastCut = 0;
      const points = run.right(this.cutNow > 1 ? 80 : 40);
      sounds.swish();
      sounds.good(run.streak);
      kit.burst(thing.x, thing.y, 20, [TONES[thing.tone], "#ffffff"]);
      kit.say(
        this.cutNow > 1 ? `כפול! +${points}` : `+${points}`,
        thing.x,
        thing.y - 20,
        "#ffd34d",
        32,
      );
    } else {
      kit.shake(12);
      kit.light("#ff2447");
      sounds.bad();
      run.wrong(this.sorting.lesson(thing.item));
    }
  }

  draw() {
    const { kit } = this;
    const c = kit.context;
    kit.cover("back/wood");
    c.fillStyle = "rgb(30 10 0 / 0.22)";
    c.fillRect(0, 0, kit.width, kit.height);

    const tile = (thing: Flying) => {
      kit.sprite(`game/tile${thing.tone}`, 0, 0, thing.size);
      kit.text(thing.item!.text, 0, 0, thing.size * 0.78, thing.size * 0.128, {
        lines: 2,
        maxHeight: thing.size * 0.34,
        edge: "rgb(10 10 40 / 0.4)",
        weight: 900,
      });
    };
    for (const half of this.halves) {
      c.save();
      c.globalAlpha = clamp(1.6 - half.age * 1.5, 0, 1);
      c.translate(half.x, half.y);
      c.rotate(half.turn);
      // Everything on one side of the cut.
      c.save();
      c.rotate(half.angle);
      c.beginPath();
      c.rect(-400, half.side < 0 ? -400 : 0, 800, 400);
      c.restore();
      c.clip();
      tile(half);
      c.restore();
    }
    for (const thing of this.flying) {
      kit.shadow(thing.x + 8, thing.y + thing.size * 0.28, thing.size * 0.7, 0.2);
      if (!thing.item) {
        kit.sprite("game/bomb", thing.x, thing.y, thing.size, { turn: thing.turn });
        // The fuse burns.
        const [fx, fy] = [0.26, -0.4];
        const [cos, sin] = [Math.cos(thing.turn), Math.sin(thing.turn)];
        if (Math.random() < 0.5)
          kit.burst(
            thing.x + (fx * cos - fy * sin) * thing.size,
            thing.y + (fx * sin + fy * cos) * thing.size,
            1,
            ["#ffd34d", "#ff8a3d"],
            0.3,
          );
        continue;
      }
      c.save();
      c.translate(thing.x, thing.y);
      c.rotate(thing.turn);
      tile(thing);
      c.restore();
    }

    if (this.trail.length > 1) {
      // A blade: thin where it was, thick where the finger is.
      c.lineCap = "round";
      c.lineJoin = "round";
      for (let i = 1; i < this.trail.length; i++) {
        const [a, b] = [this.trail[i - 1], this.trail[i]];
        const share = i / this.trail.length;
        for (const [width, color] of [
          [15 * share, "rgb(120 220 255 / 0.4)"],
          [7 * share, "#ffffff"],
        ] as const) {
          c.strokeStyle = color;
          c.lineWidth = width;
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.lineTo(b.x, b.y);
          c.stroke();
        }
      }
    }
    if (this.bang) {
      const { x, y, age } = this.bang;
      const t = age / 0.6;
      c.globalAlpha = 1 - t;
      c.strokeStyle = "#ffe08a";
      c.lineWidth = 18 * (1 - t);
      c.beginPath();
      c.arc(x, y, 30 + t * 190, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
    }
    if (this.banner > 0) {
      c.globalAlpha = clamp(Math.min(this.banner * 3, (1.9 - this.banner) * 5), 0, 1);
      kit.text(this.sorting.title, kit.width / 2, kit.height * 0.5, kit.width * 0.86, 44, {
        edge: "rgb(50 20 0 / 0.8)",
        weight: 900,
        lines: 3,
      });
      c.globalAlpha = 1;
    }
  }
}

export default function SliceGame({ bank, run }: GameProps) {
  return (
    <CanvasGame
      label="מושגים עפים באוויר. חותכים בהחלקה רק את מה ששייך לנושא."
      pictures={["back/wood", "game/bomb", ...TONES.map((_, i) => `game/tile${i}`)]}
      create={(kit) => new Slice(kit, bank, run)}
    />
  );
}
