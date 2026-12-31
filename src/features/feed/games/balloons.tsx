"use client";

import type { Bank } from "./bank";
import { CanvasGame } from "./canvas-game";
import { between, clamp, type Game, type Kit, TONES } from "./engine";
import type { GameProps, Run } from "./list";
import { type Item, Sorting } from "./sorting";
import { sounds } from "./sounds";

interface Balloon extends Item {
  x: number;
  y: number;
  tone: number;
  speed: number;
  size: number;
  phase: number;
  /** Seconds since it was touched by mistake. */
  shy: number;
}

/** Where the round part is in the picture, and how large it is there. */
const MIDDLE = 0.36;
const ROUND = 0.285;

class Balloons implements Game {
  private sorting: Sorting;
  private balloons: Balloon[] = [];
  private wait = 1.4;
  private lane = 0;
  private banner = 0;
  private made = 0;

  constructor(
    private kit: Kit,
    bank: Bank,
    private run: Run,
  ) {
    this.sorting = new Sorting(bank, 5, 13);
    this.begin();
  }

  private begin() {
    this.run.ask(`פוצצו: ${this.sorting.title}`);
    this.banner = 1.9;
    this.wait = 0.9;
  }

  private add() {
    const { kit, sorting } = this;
    const lanes = kit.width > 520 ? 4 : 3;
    const size = clamp((kit.width / lanes) * 1.47, 150, 230);
    // Neighbours are never in the same lane, so no word hides another.
    this.lane = (this.lane + 1 + (Math.random() < 0.5 ? 0 : lanes - 2)) % lanes;
    const wide = Math.min(kit.width, 640) / lanes;
    this.balloons.push({
      ...sorting.next(),
      x: (kit.width - wide * lanes) / 2 + wide * (this.lane + 0.5) + between(-6, 6),
      y: kit.height + size * 0.6,
      tone: this.made++ % TONES.length,
      speed: (kit.height / 7.6) * (1 + sorting.round * 0.1) * between(0.94, 1.08),
      size,
      phase: Math.random() * 6,
      shy: 0,
    });
  }

  step(seconds: number) {
    this.banner = Math.max(0, this.banner - seconds);
    if (this.run.isOver) return;
    this.wait -= seconds;
    if (this.wait <= 0 && !this.sorting.isEmpty) {
      this.add();
      this.wait = Math.max(1.28 - this.sorting.round * 0.12, 0.72);
    }
    for (const balloon of this.balloons) {
      balloon.y -= balloon.speed * seconds;
      if (balloon.shy > 0) balloon.shy += seconds;
      if (balloon.y < this.kit.top + 6 && balloon.belongs && balloon.shy === 0) {
        balloon.shy = 0.01;
        this.kit.say("פספסתם", balloon.x, this.kit.top + 60, "#ffffff", 20);
      }
    }
    this.balloons = this.balloons.filter(
      (balloon) => balloon.y > this.kit.top - balloon.size * 1.2 && balloon.shy < 0.8,
    );
    this.run.progress(this.sorting.share);
    if (this.sorting.isEmpty && this.balloons.length === 0) {
      if (this.sorting.isLast) this.run.over();
      else {
        this.sorting.nextRound();
        this.begin();
      }
    }
  }

  down(x: number, y: number) {
    if (this.run.isOver) return;
    // The one in front is the last that was drawn.
    const at = this.balloons.findLastIndex((balloon) => {
      const round = balloon.size * ROUND * 1.12;
      return balloon.shy === 0 && Math.hypot(x - balloon.x, (y - balloon.y) / 1.18) < round;
    });
    if (at < 0) return;
    const balloon = this.balloons[at];
    if (balloon.belongs) {
      this.balloons.splice(at, 1);
      const points = this.run.right(40);
      sounds.pop();
      sounds.good(this.run.streak);
      this.kit.burst(balloon.x, balloon.y, 26, [TONES[balloon.tone], "#ffffff", "#ffd34d"]);
      this.kit.say(`+${points}`, balloon.x, balloon.y, "#ffd34d", 32);
    } else {
      balloon.shy = 0.01;
      this.kit.shake(12);
      this.kit.light("#ff2447");
      sounds.bad();
      this.run.wrong(this.sorting.lesson(balloon));
    }
  }

  draw() {
    const { kit } = this;
    kit.cover("back/hills");
    for (const balloon of this.balloons) {
      const sway = Math.sin(kit.time * 1.5 + balloon.phase);
      const shiver = balloon.shy > 0 ? Math.sin(balloon.shy * 50) * 7 * (1 - balloon.shy / 0.8) : 0;
      const x = balloon.x + sway * 3 + shiver;
      const { size } = balloon;
      const alpha = balloon.shy > 0 ? clamp(1.4 - balloon.shy * 1.8, 0, 1) : 1;
      kit.sprite(`game/balloon${balloon.tone}`, x, balloon.y, size, {
        anchor: [0.5, MIDDLE],
        turn: sway * 0.035,
        alpha,
      });
      kit.context.globalAlpha = alpha;
      kit.text(balloon.text, x, balloon.y, size * 0.5, size * 0.118, {
        edge: "rgb(10 10 40 / 0.55)",
        lines: 3,
        maxHeight: size * 0.46,
        weight: 900,
      });
      kit.context.globalAlpha = 1;
    }
    if (this.banner > 0) {
      const alpha = clamp(Math.min(this.banner * 3, (1.9 - this.banner) * 5), 0, 1);
      kit.context.globalAlpha = alpha;
      kit.text(this.sorting.title, kit.width / 2, kit.height * 0.46, kit.width * 0.86, 44, {
        edge: "rgb(10 30 80 / 0.8)",
        weight: 900,
        lines: 3,
      });
      kit.context.globalAlpha = 1;
    }
  }
}

export default function BalloonsGame({ bank, run }: GameProps) {
  return (
    <CanvasGame
      label="בלונים עם מושגים. נוגעים רק במה ששייך לנושא."
      pictures={["back/hills", ...TONES.map((_, i) => `game/balloon${i}`)]}
      create={(kit) => new Balloons(kit, bank, run)}
    />
  );
}
