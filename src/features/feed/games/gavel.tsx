"use client";

import type { Bank, Fact } from "./bank";
import { CanvasGame } from "./canvas-game";
import { clamp, type Game, type Kit } from "./engine";
import type { GameProps, Run } from "./list";
import { sounds } from "./sounds";

const FACTS = 24;
const ROWS = 3;
const UP = 0.28;

interface Sign {
  fact: Fact;
  row: number;
  age: number;
  stays: number;
  /** Seconds since the gavel came down on it. */
  struck: number;
}

class Gavel implements Game {
  private facts: Fact[];
  private shown = 0;
  private signs: Sign[] = [];
  private wait = 0.7;
  private last = -1;
  /** A mistake is explained over the first row, so nothing happens there meanwhile. */
  private told = 0;
  private blow: { x: number; y: number; age: number } | null = null;

  constructor(
    private kit: Kit,
    bank: Bank,
    private run: Run,
  ) {
    this.facts = bank.facts;
    run.ask("דפקו רק על מה שלא נכון");
  }

  private rowAt(row: number) {
    const { kit } = this;
    const high = (kit.height - kit.top - 14) / ROWS;
    const wide = Math.min(kit.width - 24, 470);
    const podium = Math.min(wide * 0.62, high * 0.74);
    return {
      foot: kit.top + 10 + high * (row + 1),
      high,
      wide,
      podium,
      /** The top edge of the podium. */
      edge: kit.top + 10 + high * (row + 1) - podium * 0.62,
    };
  }

  step(seconds: number) {
    if (this.blow) {
      this.blow.age += seconds;
      if (this.blow.age > 0.45) this.blow = null;
    }
    this.told = Math.max(0, this.told - seconds);
    for (const sign of this.signs) {
      if (this.told > 0 && sign.row === 0 && sign.struck === 0) continue;
      sign.age += seconds;
      if (sign.struck > 0) sign.struck += seconds;
      else if (sign.age > sign.stays && !sign.fact.isTrue && sign.stays > 0) {
        this.kit.say(
          "השקר ברח!",
          this.kit.width / 2,
          this.rowAt(sign.row).edge - 20,
          "#ffffff",
          24,
        );
        sign.stays = -1;
      }
    }
    this.signs = this.signs.filter((sign) =>
      sign.struck > 0
        ? sign.struck < 0.75
        : sign.stays > 0
          ? sign.age < sign.stays + UP
          : sign.age < 0,
    );
    if (this.run.isOver) return;
    this.wait -= seconds;
    if (this.wait <= 0 && this.shown < FACTS) {
      const free = [0, 1, 2].filter(
        (row) =>
          row !== this.last &&
          (row > 0 || this.told === 0) &&
          !this.signs.some((sign) => sign.row === row),
      );
      if (free.length > 0) {
        const fact = this.facts[this.shown++];
        const row = free[Math.floor(Math.random() * free.length)];
        this.last = row;
        // Longer sentences stay longer. All of them go sooner as the game goes on.
        const stays = (2.6 + fact.text.length * 0.068) * (1 - (this.shown / FACTS) * 0.25);
        this.signs.push({ fact, row, age: 0, stays, struck: 0 });
        sounds.turn();
        this.wait = 2.35 - (this.shown / FACTS) * 0.8;
        this.run.progress(this.shown / FACTS);
      }
    }
    if (this.shown >= FACTS && this.signs.length === 0) this.run.over();
  }

  down(x: number, y: number) {
    if (this.run.isOver) return;
    const sign = this.signs.find(({ row, struck, stays }) => {
      const { edge, high, wide } = this.rowAt(row);
      return (
        struck === 0 &&
        stays > 0 &&
        Math.abs(x - this.kit.width / 2) < wide / 2 &&
        y < edge + high * 0.3 &&
        y > edge - high * 0.62
      );
    });
    this.blow = { x, y, age: 0 };
    sounds.hit();
    if (!sign) return;
    sign.struck = 0.001;
    const { kit, run } = this;
    kit.shake(10);
    if (sign.fact.isTrue) {
      kit.light("#ff2447");
      sounds.bad();
      this.told = 3.4;
      run.wrong({ question: sign.fact.text, answer: "זה דווקא נכון", why: sign.fact.why });
    } else {
      const points = run.right(80);
      sounds.good(run.streak);
      kit.burst(x, y, 30, ["#ff6b57", "#ffffff", "#ffd34d"]);
      kit.say(`+${points}`, x, y - 50, "#ffd34d", 36);
    }
  }

  draw() {
    const { kit } = this;
    const c = kit.context;
    kit.cover("back/court");
    c.fillStyle = "rgb(20 8 0 / 0.38)";
    c.fillRect(0, 0, kit.width, kit.height);
    for (let row = 0; row < ROWS; row++) {
      const { foot, high, wide, podium, edge } = this.rowAt(row);
      const sign = this.signs.find((item) => item.row === row);
      if (sign) {
        const tall = Math.min(high * 0.5, 104);
        const rise = clamp(sign.age / UP, 0, 1);
        const fall =
          sign.struck > 0
            ? clamp((sign.struck - 0.4) / 0.3, 0, 1)
            : clamp((sign.age - sign.stays) / UP, 0, 1);
        const bounce = rise < 1 ? rise * (1.9 - 0.9 * rise) : 1;
        const up = bounce * (1 - fall);
        c.save();
        c.beginPath();
        c.rect(0, edge - high, kit.width, high + podium * 0.09);
        c.clip();
        const x =
          kit.width / 2 + (sign.struck > 0 ? Math.sin(sign.struck * 60) * 6 * (1 - fall) : 0);
        const y = edge - tall * 0.56 + (1 - up) * (tall + 22);
        c.fillStyle = "#7a4a26";
        c.fillRect(x - 7, y, 14, tall * 1.6);
        const { isTrue } = sign.fact;
        const fill = sign.struck > 0 ? (isTrue ? "#1fc77e" : "#ef3e58") : "#fffaf0";
        c.save();
        c.translate(x, y);
        c.rotate(sign.struck > 0 ? 0.03 : Math.sin(kit.time * 2 + row) * 0.008);
        kit.card(sign.fact.text, 0, 0, wide, tall, {
          fill,
          color: sign.struck > 0 ? "#ffffff" : "#26140a",
          size: 20,
          lines: 3,
          round: 16,
          edge: sign.struck > 0 ? "#ffffff" : "#c98d4d",
        });
        c.restore();
        // The time that is left, under the words.
        if (sign.struck === 0 && sign.stays > 0) {
          const left = clamp(1 - sign.age / sign.stays, 0, 1);
          c.fillStyle = left < 0.3 ? "#ef3e58" : "#e2a55a";
          c.beginPath();
          c.roundRect(x - wide * 0.42 * left, y + tall / 2 - 9, wide * 0.84 * left, 4, 2);
          c.fill();
        }
        c.restore();
      }
      kit.shadow(kit.width / 2, foot - podium * 0.02, podium * 0.95, 0.4);
      kit.sprite("game/podium", kit.width / 2, foot, podium, { anchor: [0.5, 0.89] });
    }
    if (this.blow) {
      const { x, y, age } = this.blow;
      const hit = clamp(age / 0.09, 0, 1);
      const size = clamp(kit.width * 0.42, 140, 200);
      if (age > 0.07) {
        const t = clamp((age - 0.07) / 0.3, 0, 1);
        c.strokeStyle = "#ffe9a8";
        c.lineWidth = 6 * (1 - t);
        c.globalAlpha = 1 - t;
        c.beginPath();
        c.arc(x, y, 16 + 60 * t, 0, Math.PI * 2);
        c.stroke();
        c.globalAlpha = 1;
      }
      kit.sprite("obj/gavel", x + size * 0.12, y - size * 0.14, size, {
        frame: 9,
        turn: (1 - hit) * 0.9,
        alpha: clamp((0.45 - age) / 0.15, 0, 1),
        anchor: [0.5, 0.5],
      });
    }
  }
}

export default function GavelGame({ bank, run }: GameProps) {
  return (
    <CanvasGame
      label="משפטים עולים מאחורי דוכנים. נוגעים רק במשפטים שאינם נכונים."
      pictures={["back/court", "game/podium", "obj/gavel"]}
      create={(kit) => new Gavel(kit, bank, run)}
    />
  );
}
