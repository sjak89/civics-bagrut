"use client";

import type { Bank } from "./bank";
import { CanvasGame } from "./canvas-game";
import { between, clamp, type Game, type Kit, near, type Way } from "./engine";
import type { GameProps, Run } from "./list";
import { type Item, Sorting } from "./sorting";
import { sounds } from "./sounds";

interface Slip extends Item {
  /** The middle of its way from side to side. */
  from: number;
  x: number;
  y: number;
  speed: number;
  phase: number;
  /** Seconds since it fell in. */
  inside: number;
}

class Ballot implements Game {
  private sorting: Sorting;
  private slips: Slip[] = [];
  private x: number;
  private goal: number;
  private wait = 1.5;
  private banner = 1.9;
  private side = 1;
  private jolt = 0;
  private grabbed: number | null = null;

  constructor(
    private kit: Kit,
    bank: Bank,
    private run: Run,
  ) {
    this.sorting = new Sorting(bank, 5, 13);
    this.x = this.goal = kit.width / 2;
    run.ask(`תפסו: ${this.sorting.title}`);
  }

  private get box() {
    return clamp(this.kit.width * 0.4, 138, 210);
  }
  private get mouth() {
    return this.kit.height - this.box * 0.74 - 26;
  }

  down(x: number) {
    this.grabbed = x - this.goal;
    // Far from the box, it comes to the finger.
    if (Math.abs(this.grabbed) > this.box * 0.6) this.grabbed = 0;
    this.move(x);
  }
  move(x: number) {
    if (this.grabbed === null) this.grabbed = 0;
    const edge = this.box * 0.4;
    this.goal = clamp(x - this.grabbed, edge, this.kit.width - edge);
  }
  up() {
    this.grabbed = null;
  }
  swipe(way: Way) {
    // Only the arrows of a keyboard. A finger moves the box itself.
    if (this.grabbed !== null) return;
    const step = way === "left" ? -1 : way === "right" ? 1 : 0;
    this.goal = clamp(
      this.goal + step * this.box * 0.8,
      this.box * 0.4,
      this.kit.width - this.box * 0.4,
    );
  }

  step(seconds: number) {
    const { kit, run, sorting } = this;
    this.banner = Math.max(0, this.banner - seconds);
    this.jolt = Math.max(0, this.jolt - seconds);
    this.x = near(this.x, this.goal, 24, seconds);
    for (const slip of this.slips) {
      if (slip.inside > 0) {
        slip.inside += seconds;
        slip.x = near(slip.x, this.x, 20, seconds);
        slip.y += 260 * seconds;
        continue;
      }
      const before = slip.y;
      slip.y += slip.speed * seconds;
      slip.x = slip.from + Math.sin(kit.time * 1.9 + slip.phase) * 11;
      const isOver = Math.abs(slip.x - this.x) < this.box * 0.46;
      if (before < this.mouth && slip.y >= this.mouth && isOver && !run.isOver) this.catch(slip);
    }
    this.slips = this.slips.filter((slip) => slip.inside < 0.24 && slip.y < kit.height + 80);
    if (run.isOver) return;
    this.wait -= seconds;
    if (this.wait <= 0 && !sorting.isEmpty) {
      const wide = clamp(kit.width * 0.4, 140, 200);
      this.side = -this.side;
      const middle = kit.width / 2;
      const reach = Math.min(kit.width - wide - 26, 460) / 2;
      const from = middle + this.side * between(0.25, 1) * reach;
      this.slips.push({
        ...sorting.next(),
        from,
        x: from,
        y: kit.top - 30,
        speed: ((this.mouth - kit.top) / 4.4) * (1 + sorting.round * 0.11),
        phase: Math.random() * 6,
        inside: 0,
      });
      this.wait = 1.55 - sorting.round * 0.13;
    }
    run.progress(sorting.share);
    if (sorting.isEmpty && this.slips.length === 0) {
      if (sorting.isLast) run.over();
      else {
        sorting.nextRound();
        run.ask(`תפסו: ${sorting.title}`);
        this.banner = 1.9;
        this.wait = 1;
      }
    }
  }

  private catch(slip: Slip) {
    const { kit, run } = this;
    slip.inside = 0.001;
    this.jolt = 0.22;
    if (slip.belongs) {
      const points = run.right(40);
      sounds.good(run.streak);
      kit.burst(this.x, this.mouth, 20);
      kit.say(`+${points}`, this.x, this.mouth - 46, "#ffd34d", 34);
    } else {
      kit.shake(12);
      kit.light("#ff2447");
      sounds.bad();
      run.wrong(this.sorting.lesson(slip));
    }
  }

  draw() {
    const { kit } = this;
    const c = kit.context;
    kit.cover("back/square");
    const { box } = this;
    const wide = clamp(kit.width * 0.42, 144, 206);

    const slip = (item: Slip) => {
      const turn = Math.sin(kit.time * 1.9 + item.phase) * 0.13;
      const small = item.inside > 0 ? 1 - item.inside * 2.6 : 1;
      kit.sprite("game/slip", item.x, item.y, wide * small, { turn });
      c.save();
      c.translate(item.x, item.y);
      // The picture itself leans a little.
      c.rotate(turn - 0.045);
      kit.text(item.text, 0, wide * 0.05 * small, wide * 0.8 * small, wide * 0.118 * small, {
        color: "#1b1b45",
        lines: 2,
        maxHeight: wide * 0.32,
      });
      c.restore();
    };
    this.slips.filter((item) => item.inside === 0).forEach(slip);
    // What fell in is seen only above the edge of the box.
    c.save();
    c.beginPath();
    c.rect(0, 0, kit.width, this.mouth + box * 0.07);
    c.clip();
    this.slips.filter((item) => item.inside > 0).forEach(slip);
    c.restore();

    const press = this.jolt > 0 ? Math.sin((this.jolt / 0.22) * Math.PI) : 0;
    kit.shadow(this.x, kit.height - 24, box * 1.05, 0.35);
    kit.sprite("game/ballotbox", this.x, kit.height - 20, box * (1 + press * 0.07), {
      anchor: [0.5, 0.93],
      stretch: 1 - press * 0.12,
      turn: clamp((this.goal - this.x) / 400, -0.12, 0.12),
    });
    if (this.banner > 0) {
      c.globalAlpha = clamp(Math.min(this.banner * 3, (1.9 - this.banner) * 5), 0, 1);
      kit.text(this.sorting.title, kit.width / 2, kit.height * 0.48, kit.width * 0.86, 44, {
        edge: "rgb(40 20 90 / 0.8)",
        weight: 900,
        lines: 3,
      });
      c.globalAlpha = 1;
    }
  }
}

export default function BallotGame({ bank, run }: GameProps) {
  return (
    <CanvasGame
      label="קלפי שתופסת פתקים. גוררים אותה, או מזיזים בחיצים, אל מה ששייך לנושא."
      pictures={["back/square", "game/slip", "game/ballotbox"]}
      create={(kit) => new Ballot(kit, bank, run)}
    />
  );
}
