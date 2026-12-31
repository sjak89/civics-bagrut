"use client";

import { Eraser, RotateCcw, Trash2, Undo2 } from "lucide-react";
import * as React from "react";

import { callApi } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { Sprite } from "../sprite";
import { type Judgement, LARGEST_DRAWING } from "./judge";
import type { GameProps } from "./list";
import { sounds } from "./sounds";

const INKS = ["#1b1b3c", "#e5364f", "#ff9d1c", "#22a866", "#2f6bff", "#9b45e6"];
const PAPER = "#ffffff";
const WIDTHS = [5, 12];
/** Somebody who waits longer than this checks the drawing alone. */
const PATIENCE_MS = 38_000;
/** The picture that is sent is this wide. Lines stay clear, and it fits in one request. */
const SENT = 480;

interface Line {
  color: string;
  width: number;
  points: [number, number][];
}

function paint(c: CanvasRenderingContext2D, lines: Line[], scale: number) {
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const { color, width, points } of lines) {
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = width * scale;
    c.beginPath();
    const [[x, y], ...rest] = points;
    if (rest.length === 0) {
      c.arc(x * scale, y * scale, (width * scale) / 2, 0, Math.PI * 2);
      c.fill();
      continue;
    }
    c.moveTo(x * scale, y * scale);
    // Through the middles of the points, so that a quick line is smooth.
    rest.forEach(([px, py], i) => {
      const next = rest[i + 1];
      if (!next) c.lineTo(px * scale, py * scale);
      else
        c.quadraticCurveTo(
          px * scale,
          py * scale,
          ((px + next[0]) / 2) * scale,
          ((py + next[1]) / 2) * scale,
        );
    });
    c.stroke();
  }
}

function pictureOf(lines: Line[], width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = SENT;
  canvas.height = Math.round((SENT * height) / width);
  const c = canvas.getContext("2d")!;
  c.fillStyle = PAPER;
  c.fillRect(0, 0, canvas.width, canvas.height);
  paint(c, lines, SENT / width);
  for (let quality = 0.8; quality > 0.15; quality -= 0.15) {
    const image = canvas.toDataURL("image/jpeg", quality);
    if (image.length < LARGEST_DRAWING) return image;
  }
  return null;
}

/** An idea to draw. The AI says how clearly the drawing shows it. */
export default function DrawGame({ bank, run }: GameProps) {
  const [ideas] = React.useState(() => bank.drawings);
  const [at, setAt] = React.useState(0);
  const [lines, setLines] = React.useState<Line[]>([]);
  const [ink, setInk] = React.useState(INKS[0]);
  const [width, setWidth] = React.useState(WIDTHS[0]);
  const [stage, setStage] = React.useState<"draw" | "wait" | "told" | "self">("draw");
  const [judgement, setJudgement] = React.useState<Judgement | null>(null);
  const [excuse, setExcuse] = React.useState("");
  const [seen, setSeen] = React.useState<string[]>([]);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const open = React.useRef<Line | null>(null);
  /** How large the paper was while it was drawn on. */
  const paper = React.useRef([1, 1]);
  const drawing = ideas[at % ideas.length];

  React.useEffect(() => {
    run.ask(null);
  }, [run]);

  const redraw = React.useCallback(() => {
    const element = canvas.current;
    if (!element) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2.5);
    const [w, h] = [element.clientWidth, element.clientHeight];
    if (element.width !== Math.round(w * scale) || element.height !== Math.round(h * scale)) {
      element.width = Math.round(w * scale);
      element.height = Math.round(h * scale);
    }
    const c = element.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, element.width, element.height);
    if (stage === "draw") paper.current = [w, h];
    // Beside what is said about it there is less room, and the whole drawing is still seen.
    const fit = Math.min(1, w / paper.current[0], h / paper.current[1]);
    c.translate(((w - paper.current[0] * fit) / 2) * scale, 0);
    paint(c, open.current ? [...lines, open.current] : lines, scale * fit);
  }, [lines, stage]);

  React.useEffect(() => {
    redraw();
    const observer = new ResizeObserver(redraw);
    if (canvas.current) observer.observe(canvas.current);
    return () => observer.disconnect();
  }, [redraw]);

  const point = (event: React.PointerEvent): [number, number] => {
    const box = event.currentTarget.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };

  async function judge() {
    const box = canvas.current!;
    const image = pictureOf(lines, box.clientWidth, box.clientHeight);
    setStage("wait");
    sounds.swish();
    const result = image
      ? await callApi<Judgement>("/api/feed/drawing", {
          body: { idea: drawing.idea, image },
          timeoutMs: PATIENCE_MS,
        })
      : null;
    if (result?.ok) {
      setJudgement(result.data);
      setStage("told");
      if (result.data.score >= 65) sounds.win();
      else sounds.good();
    } else {
      setExcuse(
        result && (result.code === "daily_limit" || result.code === "ai_failed")
          ? result.message
          : "השופט החכם לא זמין כרגע. אפשר לבדוק לבד.",
      );
      setStage("self");
    }
  }

  function finish(score: number) {
    if (run.isOver) return;
    run.bonus(score);
    run.note({ question: drawing.idea, answer: drawing.shows.join(", ") });
    run.over();
  }

  const selfScore = Math.round((seen.length / drawing.shows.length) * 90);

  return (
    <div className="game-body !justify-start !pt-2">
      <div className="draw-idea">
        <p className="text-sm font-bold opacity-80">ציירו</p>
        <p className="text-2xl leading-tight font-black">{drawing.idea}</p>
        <p className="text-[0.9375rem] leading-snug opacity-90">{drawing.task}</p>
      </div>

      <div className="draw-paper" data-stage={stage}>
        <canvas
          ref={canvas}
          role="img"
          aria-label={`הציור שלך: ${drawing.idea}`}
          className={cn(stage !== "draw" && "pointer-events-none")}
          onPointerDown={(event) => {
            if (stage !== "draw") return;
            event.currentTarget.setPointerCapture(event.pointerId);
            open.current = {
              color: ink,
              width: ink === PAPER ? 30 : width,
              points: [point(event)],
            };
            redraw();
          }}
          onPointerMove={(event) => {
            const line = open.current;
            if (!line) return;
            const [x, y] = point(event);
            const [lx, ly] = line.points.at(-1)!;
            if (Math.hypot(x - lx, y - ly) < 1.5) return;
            line.points.push([x, y]);
            redraw();
          }}
          onPointerUp={() => {
            const line = open.current;
            open.current = null;
            if (line) setLines((all) => [...all, line]);
          }}
          onPointerCancel={() => {
            open.current = null;
            redraw();
          }}
        />
        {lines.length === 0 && stage === "draw" && (
          <p className="draw-hint" aria-hidden>
            מציירים כאן עם האצבע
          </p>
        )}
        {stage === "wait" && (
          <div className="draw-wait" role="status">
            <Sprite name="obj/eye" className="size-28" />
            <p className="text-xl font-black">השופט החכם מסתכל…</p>
          </div>
        )}
      </div>

      {stage === "draw" && (
        <>
          <div className="flex w-full max-w-md items-center justify-between gap-1">
            {INKS.map((color, index) => (
              <button
                key={color}
                type="button"
                aria-label={`צבע ${index + 1}`}
                aria-pressed={ink === color}
                onClick={() => setInk(color)}
                className="draw-ink"
                style={{ "--ink": color } as React.CSSProperties}
              />
            ))}
            <button
              type="button"
              aria-label={width === WIDTHS[0] ? "קו עבה" : "קו דק"}
              onClick={() => setWidth(width === WIDTHS[0] ? WIDTHS[1] : WIDTHS[0])}
              className="draw-tool"
            >
              <span
                className="rounded-full bg-white"
                style={{ width: width * 1.5, height: width * 1.5 }}
              />
            </button>
            <button
              type="button"
              aria-label="מחק"
              aria-pressed={ink === PAPER}
              onClick={() => setInk(PAPER)}
              className="draw-tool"
            >
              <Eraser aria-hidden />
            </button>
          </div>
          <div className="flex w-full max-w-md items-center gap-2">
            <button
              type="button"
              aria-label="ביטול הקו האחרון"
              disabled={lines.length === 0}
              onClick={() => setLines(lines.slice(0, -1))}
              className="draw-tool size-12 disabled:opacity-40"
            >
              <Undo2 aria-hidden />
            </button>
            <button
              type="button"
              aria-label="דף חדש"
              disabled={lines.length === 0}
              onClick={() => setLines([])}
              className="draw-tool size-12 disabled:opacity-40"
            >
              <Trash2 aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => {
                setLines([]);
                setAt(at + 1);
                sounds.turn();
              }}
              className="flex h-12 items-center gap-1.5 rounded-full bg-white/16 px-3.5 text-[0.9375rem] font-bold"
            >
              <RotateCcw className="size-4.5" aria-hidden />
              מושג אחר
            </button>
            <button
              type="button"
              onClick={judge}
              disabled={lines.length === 0}
              className="feed-game-start h-12! flex-1 justify-center px-2! text-lg! transition-opacity disabled:opacity-45"
            >
              סיימתי
            </button>
          </div>
        </>
      )}

      {stage === "told" && judgement && (
        <div className="draw-told">
          <div className="flex items-center gap-4">
            <Meter score={judgement.score} />
            <p className="flex-1 text-start text-[0.9375rem] leading-snug">
              <span className="block opacity-75">מה רואים בציור:</span>
              <strong>{judgement.sees}</strong>
            </p>
          </div>
          <p className="text-start leading-snug">{judgement.good}</p>
          {judgement.score < 95 && (
            <p className="text-start leading-snug text-[#ffe58a]">{judgement.better}</p>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setStage("draw")}
              className="h-12 flex-1 rounded-full bg-white/16 font-bold"
            >
              לתקן את הציור
            </button>
            <button
              type="button"
              onClick={() => finish(judgement.score)}
              className="feed-game-start h-12! flex-1 justify-center px-2! text-lg!"
            >
              ממשיכים
            </button>
          </div>
        </div>
      )}

      {stage === "self" && (
        <div className="draw-told">
          <p className="text-start text-[0.9375rem] opacity-80">{excuse}</p>
          <p className="text-start font-black">סמנו מה רואים בציור שלכם:</p>
          <div className="grid gap-2">
            {drawing.shows.map((show) => (
              <label key={show} className="draw-show">
                <input
                  type="checkbox"
                  checked={seen.includes(show)}
                  onChange={() =>
                    setSeen(
                      seen.includes(show) ? seen.filter((item) => item !== show) : [...seen, show],
                    )
                  }
                />
                {show}
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => finish(selfScore)}
            className="feed-game-start h-12! w-full justify-center text-lg!"
          >
            {selfScore} נקודות, ממשיכים
          </button>
        </div>
      )}
    </div>
  );
}

/** A ring that fills up to the score. */
function Meter({ score }: { score: number }) {
  const [shown, setShown] = React.useState(0);
  React.useEffect(() => {
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      const share = Math.min(1, Math.max(0, (time - start) / 1100));
      setShown(Math.round(score * (1 - (1 - share) ** 3)));
      if (share < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [score]);
  const tone = score >= 85 ? "#1fc77e" : score >= 50 ? "#ffc02a" : "#ff7a59";
  return (
    <p
      className="draw-meter"
      style={{ background: `conic-gradient(${tone} ${shown * 3.6}deg, rgb(255 255 255 / 0.14) 0)` }}
      aria-label={`${score} מתוך 100`}
    >
      <span>{shown}</span>
    </p>
  );
}
