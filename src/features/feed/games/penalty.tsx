"use client";

import type { Bank, Question } from "./bank";
import { CanvasGame } from "./canvas-game";
import { clamp, type Game, type Kit, near } from "./engine";
import type { GameProps, Run } from "./list";
import { sounds } from "./sounds";

const KICKS = 10;
const FLIGHT = 0.52;
/** Where the goal is in the picture of the stadium. */
const GOAL = { left: 0.092, right: 0.908, top: 0.43, bottom: 0.752 };

class Penalty implements Game {
  private list: Question[];
  private question!: Question;
  private options: string[] = [];
  private asked = 0;
  private aim: number | null = null;
  private flown = 0;
  private after = 0;
  private isGoal = false;
  private grip: { x: number; y: number } | null = null;
  private pull = { x: 0, y: 0 };
  private ripple = 0;
  private appear = 0;
  private results: boolean[] = [];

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
    this.run.progress((this.asked - 1) / KICKS);
    this.aim = null;
    this.flown = 0;
    this.after = 0;
    this.appear = 0;
    this.pull = { x: 0, y: 0 };
  }

  /** The picture covers the screen, so the goal moves with it. */
  private get goal() {
    const { kit } = this;
    const scale = Math.max(kit.width / 9, kit.height / 16);
    const [w, h] = [9 * scale, 16 * scale];
    const [ox, oy] = [(kit.width - w) / 2, (kit.height - h) / 2 + this.lift];
    const left = Math.max(ox + GOAL.left * w, 8);
    const right = Math.min(ox + GOAL.right * w, kit.width - 8);
    return { left, right, top: oy + GOAL.top * h, bottom: oy + GOAL.bottom * h };
  }
  private get lift() {
    return Math.min(0, -(this.kit.height - 640) * 0.06);
  }
  private get spot(): [number, number] {
    return [this.kit.width / 2, this.kit.height - 92];
  }

  private target(i: number): [number, number] {
    const { left, right, top, bottom } = this.goal;
    const [w, h] = [right - left, bottom - top];
    const side = i < 2 ? 0.25 : 0.19;
    return [i % 2 ? left + w * side : right - w * side, i < 2 ? top + h * 0.17 : bottom - h * 0.24];
  }

  private kick(i: number) {
    if (this.aim !== null || this.run.isOver) return;
    this.aim = i;
    this.flown = 0;
    this.isGoal = this.options[i] === this.question.answer;
    sounds.hit();
    sounds.swish();
  }

  down(x: number, y: number) {
    if (this.aim !== null) return;
    const [bx, by] = this.spot;
    if (Math.hypot(x - bx, y - by) < 95) {
      this.grip = { x, y };
      return;
    }
    // A tap on an answer kicks there too.
    const { left, right, top, bottom } = this.goal;
    if (x > left - 10 && x < right + 10 && y > top - 24 && y < bottom + 20)
      this.kick((x > this.kit.width / 2 ? 0 : 1) + (y < (top + bottom) / 2 ? 0 : 2));
  }
  move(x: number, y: number) {
    if (this.grip) this.pull = { x: x - this.grip.x, y: y - this.grip.y };
  }
  up() {
    if (!this.grip) return;
    this.grip = null;
    const aim = this.aimed;
    this.pull = { x: 0, y: 0 };
    if (aim !== null) this.kick(aim);
  }

  /** Which answer the finger points at. */
  private get aimed() {
    const { x, y } = this.pull;
    if (Math.hypot(x, y) < 30 || y > -10) return null;
    const [bx, by] = this.spot;
    const { top, bottom } = this.goal;
    const middle = (top + bottom) / 2;
    // The line from the ball through the finger, up to the goal. A long swipe aims high.
    const across = bx + (x / -y) * (by - middle);
    return (across > this.kit.width / 2 ? 0 : 1) + (-y > (by - middle) * 0.42 ? 0 : 2);
  }

  step(seconds: number) {
    this.appear += seconds;
    this.ripple = near(this.ripple, 0, 4, seconds);
    if (this.aim === null) return;
    if (this.flown < FLIGHT) {
      this.flown = Math.min(FLIGHT, this.flown + seconds);
      if (this.flown >= FLIGHT) this.land();
      return;
    }
    this.after += seconds;
    if (this.after > (this.isGoal ? 1.15 : 2.1) && !this.run.isOver) {
      if (this.asked >= KICKS) {
        this.run.progress(1);
        this.run.over();
      } else this.next();
    }
  }

  private land() {
    const { kit, run } = this;
    const [x, y] = this.target(this.aim!);
    this.results.push(this.isGoal);
    if (this.isGoal) {
      const points = run.right();
      this.ripple = 1;
      sounds.cheer();
      kit.burst(x, y, 46);
      kit.shake(9);
      kit.say("גול!", kit.width / 2, this.goal.top - 16, "#ffd34d", 60);
      kit.say(`+${points}`, x, y - 30, "#ffffff", 32);
    } else {
      sounds.bad();
      kit.shake(8);
      kit.say("השוער תפס!", kit.width / 2, this.goal.top - 10, "#ff9aa8", 38);
      run.wrong({ question: this.question.question, answer: this.question.answer });
    }
  }

  draw() {
    const { kit, goal } = this;
    const c = kit.context;
    kit.cover("back/stadium", 0, this.lift);
    const [gw, gh] = [goal.right - goal.left, goal.bottom - goal.top];
    const t = this.flown / FLIGHT;

    // The answers hang in the corners of the net.
    const h = Math.min(gh * 0.36, 84);
    this.options.forEach((option, i) => {
      const [x, y] = this.target(i);
      const age = clamp((this.appear - i * 0.07) / 0.25, 0, 1);
      if (age <= 0) return;
      const isAnswer = this.after > 0 && option === this.question.answer;
      const isWrong = this.after > 0 && !this.isGoal && i === this.aim;
      const isAimed = this.grip !== null && this.aimed === i;
      const shaken =
        this.isGoal && i === this.aim ? Math.sin(this.after * 30) * 8 * this.ripple : 0;
      c.save();
      c.translate(x + shaken, y);
      const grow = age * (1.5 - 0.5 * age) * (isAimed ? 1.07 : 1);
      c.scale(grow, grow);
      c.globalAlpha = this.after > 0 && !isAnswer && !isWrong ? 0.55 : 1;
      // The two at the bottom leave room for the keeper.
      kit.card(option, 0, 0, gw * (i < 2 ? 0.485 : 0.37), h, {
        fill: isAnswer ? "#1fc77e" : isWrong ? "#ef3e58" : isAimed ? "#ffd34d" : "#ffffff",
        color: isAnswer || isWrong ? "#ffffff" : "#14142b",
        size: 20,
        lines: 3,
      });
      c.restore();
    });

    // The keeper.
    const size = clamp(gh * 0.8, 116, 230);
    const ground = goal.bottom + size * 0.05;
    let [kx, ky, frame, flip] = [kit.width / 2, ground, (kit.time * 8) % 8, false];
    if (this.aim !== null) {
      const [tx, ty] = this.target(this.aim);
      const isRight = tx > kit.width / 2;
      // Away from a right answer, and onto a wrong one.
      const goes = this.isGoal ? !isRight : isRight;
      const dive = clamp((t - 0.25) / 0.75, 0, 1);
      const ease = 1 - (1 - dive) ** 2;
      frame = 8 + Math.min(5, Math.floor(dive * 6));
      flip = !goes;
      kx += (goes ? 1 : -1) * gw * (this.isGoal ? 0.24 : 0.2) * ease;
      const high = this.isGoal ? 0.1 : clamp((goal.bottom - ty) / gh - 0.12, 0, 1);
      ky -= gh * high * 0.75 * Math.sin((Math.min(ease + this.after * 1.1, 1.65) / 2) * Math.PI);
      if (this.after > 0.75 && !this.isGoal) {
        frame = 14 + (Math.floor(this.after * 6) % 2);
        kx = near(kx, kit.width / 2, 3, this.after - 0.75);
        ky = ground;
        flip = false;
      }
    } else kx += Math.sin(kit.time * 1.6) * gw * 0.02;
    kit.shadow(kx, goal.bottom + 2, size * 0.55, 0.3);
    const keeper = () =>
      kit.sprite("game/keeper", kx, ky, size, { frame, flip, anchor: [0.5, 0.9] });

    // The ball.
    const [bx, by] = this.spot;
    const from = clamp(kit.width * 0.23, 76, 120);
    const ball = () => {
      if (this.aim === null) {
        kit.shadow(bx, by + from * 0.44, from * 0.8, 0.35);
        const { x, y } = this.pull;
        const reach = Math.min(1, 26 / (Math.hypot(x, y) || 1));
        kit.sprite("game/football", bx + x * reach * 0.6, by + y * reach * 0.6, from, {
          frame: this.grip ? 1 : 0,
        });
        return;
      }
      const [tx, ty] = this.target(this.aim);
      const ease = 1 - (1 - t) ** 1.7;
      const small = from * (1 - ease * 0.6);
      let [x, y] = [bx + (tx - bx) * ease, by + (ty - by) * ease - Math.sin(t * Math.PI) * 60];
      if (this.isGoal) y = Math.min(goal.bottom - small * 0.3, y + this.after ** 2 * 420);
      else if (this.after > 0.75) [x, y] = [kx + size * 0.2, ky - size * 0.42];
      kit.sprite("game/football", x, y, small, {
        frame: this.flown * 34,
        turn: this.flown * 9 + (this.isGoal ? this.after * 3 : 0),
      });
    };
    if (this.isGoal || this.after === 0) {
      keeper();
      ball();
    } else {
      ball();
      keeper();
    }

    if (this.aim === null) {
      const aim = this.grip ? this.aimed : null;
      if (aim !== null) {
        const [tx, ty] = this.target(aim);
        c.fillStyle = "#ffffff";
        for (let i = 1; i < 9; i++) {
          const s = i / 9;
          c.globalAlpha = 0.9 - s * 0.4;
          c.beginPath();
          c.arc(
            bx + (tx - bx) * s,
            by + (ty - by) * s - Math.sin(s * Math.PI) * 50,
            6.5 - s * 3,
            0,
            Math.PI * 2,
          );
          c.fill();
        }
        c.globalAlpha = 1;
      } else if (this.asked === 1 && !this.grip) {
        const t2 = (kit.time % 1.5) / 1.5;
        c.globalAlpha = Math.sin(t2 * Math.PI) * 0.9;
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(bx + t2 * 40, by - t2 * 120, 17, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
        kit.text("החליקו את הכדור לתשובה", bx, kit.height - 22, kit.width * 0.9, 20, {
          edge: "rgb(0 60 20 / 0.7)",
        });
      }
    }

    // How the kicks went so far.
    const gap = 25;
    for (let i = 0; i < KICKS; i++) {
      const x = kit.width / 2 - (i - (KICKS - 1) / 2) * gap;
      const done = this.results[i];
      c.fillStyle = done === undefined ? "rgb(0 0 0 / 0.4)" : done ? "#1fc77e" : "#ef3e58";
      c.strokeStyle = "rgb(255 255 255 / 0.75)";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, kit.top + 20, 8, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  }
}

export default function PenaltyGame({ bank, run }: GameProps) {
  return (
    <CanvasGame
      label="בעיטות עונשין. מחליקים את הכדור, או נוגעים, אל התשובה הנכונה."
      pictures={["back/stadium", "game/keeper", "game/football"]}
      create={(kit) => new Penalty(kit, bank, run)}
    />
  );
}
