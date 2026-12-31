import { artUrl, sheetOf } from "../art";

/** Everything that the games on a canvas share: pictures, words, sparks and the clock. */
export interface Game {
  /** Seconds since the last step, never more than a thirtieth. */
  step(seconds: number): void;
  draw(): void;
  down?(x: number, y: number): void;
  move?(x: number, y: number): void;
  up?(x: number, y: number): void;
  swipe?(way: Way): void;
}

export type Way = "up" | "down" | "left" | "right";

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  age: number;
  spin: number;
  round: boolean;
}

interface Floater {
  text: string;
  x: number;
  y: number;
  color: string;
  size: number;
  age: number;
}

const FONT = '"Heebo Variable", "Heebo", system-ui, sans-serif';
export const SPARKS = ["#ffd34d", "#ff6b8a", "#6cb4ff", "#5ff0b0", "#c59bff", "#ffffff"];
export const TONES = ["#ff6b57", "#ffb61e", "#22b573", "#3e7bfa", "#a855f7"];
export const FRUITS = ["#ff3b4e", "#ffc21a", "#4b6bff", "#d946ef"];

interface TextOptions {
  color?: string;
  weight?: number;
  /** A dark line around the letters, for words over a picture. */
  edge?: string;
  align?: CanvasTextAlign;
  /** The most lines, after which the letters get smaller. */
  lines?: number;
  maxHeight?: number;
}

export class Kit {
  width = 0;
  height = 0;
  /** The part of the screen under the question. */
  top = 0;
  /** Where the part begins that the bar of the phone lies over. */
  floor = 0;
  time = 0;
  private sparks: Spark[] = [];
  private floaters: Floater[] = [];
  private shaking = 0;
  private flash: { color: string; age: number } | null = null;
  private laid = new Map<string, { lines: string[]; size: number }>();

  constructor(
    readonly context: CanvasRenderingContext2D,
    private pictures: Map<string, CanvasImageSource>,
    readonly isCalm: boolean,
  ) {}

  // Pictures

  sprite(
    name: string,
    x: number,
    y: number,
    width: number,
    options: {
      frame?: number;
      turn?: number;
      alpha?: number;
      flip?: boolean;
      stretch?: number;
      /** Where (x, y) is on the picture. The middle, unless it is said here. */
      anchor?: [x: number, y: number];
      shadow?: boolean;
    } = {},
  ) {
    const picture = this.pictures.get(name);
    if (!picture) return;
    const { w, h, n, cols } = sheetOf(name);
    const { frame = 0, turn = 0, alpha = 1, flip, stretch = 1, anchor = [0.5, 0.5] } = options;
    const index = ((Math.floor(frame) % n) + n) % n;
    const height = ((width * h) / w) * stretch;
    const c = this.context;
    c.save();
    c.globalAlpha *= alpha;
    c.translate(x, y);
    if (turn) c.rotate(turn);
    if (flip) c.scale(-1, 1);
    c.drawImage(
      picture,
      (index % cols) * w,
      Math.floor(index / cols) * h,
      w,
      h,
      -width * anchor[0],
      -height * anchor[1],
      width,
      height,
    );
    c.restore();
  }

  /** Fills the screen with a picture, as a background. */
  cover(name: string, shiftX = 0, shiftY = 0, zoom = 1) {
    const picture = this.pictures.get(name) as HTMLImageElement | ImageBitmap | undefined;
    if (!picture) {
      this.context.fillStyle = "#101024";
      this.context.fillRect(0, 0, this.width, this.height);
      return;
    }
    const scale = Math.max(this.width / picture.width, this.height / picture.height) * zoom;
    const [w, h] = [picture.width * scale, picture.height * scale];
    this.context.drawImage(
      picture,
      (this.width - w) / 2 + shiftX,
      (this.height - h) / 2 + shiftY,
      w,
      h,
    );
  }

  shadow(x: number, y: number, width: number, alpha = 0.25) {
    const c = this.context;
    c.save();
    c.globalAlpha *= alpha;
    c.fillStyle = "#05050e";
    c.beginPath();
    c.ellipse(x, y, Math.max(0, width / 2), Math.max(0, width / 7), 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Words

  /** Words in the middle of a box, as large as they fit. Returns the size of the letters. */
  text(
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    size: number,
    options: TextOptions = {},
  ) {
    const { color = "#fff", weight = 800, edge, align = "center", lines = 2, maxHeight } = options;
    const c = this.context;
    const key = `${text}|${Math.round(maxWidth)}|${size}|${weight}|${lines}|${maxHeight}`;
    let laid = this.laid.get(key);
    if (!laid) {
      laid = this.lay(text, maxWidth, size, weight, lines, maxHeight);
      if (this.laid.size > 300) this.laid.clear();
      this.laid.set(key, laid);
    }
    c.save();
    c.direction = "rtl";
    c.textAlign = align;
    c.textBaseline = "middle";
    c.font = `${weight} ${laid.size}px ${FONT}`;
    c.lineJoin = "round";
    const step = laid.size * 1.12;
    laid.lines.forEach((line, index) => {
      const at = y + (index - (laid.lines.length - 1) / 2) * step + laid.size * 0.05;
      if (edge) {
        c.strokeStyle = edge;
        c.lineWidth = laid.size * 0.24;
        c.strokeText(line, x, at);
      }
      c.fillStyle = color;
      c.fillText(line, x, at);
    });
    c.restore();
    return laid.size;
  }

  /** A raised card with words on it. (x, y) is its middle. */
  card(
    text: string,
    x: number,
    y: number,
    w: number,
    h: number,
    {
      fill = "#ffffff",
      color = "#14142b",
      deep = "rgb(10 10 40 / 0.35)",
      size = 18,
      lines = 2,
      round = Math.min(h / 2.6, 18),
      edge,
    }: {
      fill?: string;
      color?: string;
      deep?: string;
      size?: number;
      lines?: number;
      round?: number;
      edge?: string;
    } = {},
  ) {
    const c = this.context;
    c.save();
    c.fillStyle = deep;
    roundRect(c, x - w / 2, y - h / 2 + 4, w, h, round);
    c.fill();
    c.fillStyle = fill;
    roundRect(c, x - w / 2, y - h / 2, w, h, round);
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 3;
      c.stroke();
    }
    c.restore();
    this.text(text, x, y, w - 16, size, { color, lines, maxHeight: h - 8 });
  }

  private lay(
    text: string,
    maxWidth: number,
    size: number,
    weight: number,
    most: number,
    maxHeight?: number,
  ) {
    const c = this.context;
    const words = text.split(" ");
    for (let now = size; ; now -= 0.5) {
      c.font = `${weight} ${now}px ${FONT}`;
      const lines: string[] = [];
      let open = "";
      for (const word of words) {
        const longer = open ? `${open} ${word}` : word;
        if (open && c.measureText(longer).width > maxWidth) {
          lines.push(open);
          open = word;
        } else open = longer;
      }
      lines.push(open);
      const isWide = lines.some((line) => c.measureText(line).width > maxWidth);
      const isHigh = lines.length > most || (maxHeight && lines.length * now * 1.12 > maxHeight);
      if ((!isWide && !isHigh) || now <= 9) return { lines, size: now };
    }
  }

  // Joy and sorrow

  burst(x: number, y: number, count = 22, colors: string[] = SPARKS, power = 1) {
    if (this.isCalm) count = Math.ceil(count / 4);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (90 + Math.random() * 330) * power;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 130 * power,
        size: 3 + Math.random() * 7,
        color: colors[i % colors.length],
        life: 0.5 + Math.random() * 0.6,
        age: 0,
        spin: (Math.random() - 0.5) * 14,
        round: i % 3 === 0,
      });
    }
  }

  say(text: string, x: number, y: number, color = "#ffd34d", size = 30) {
    this.floaters.push({ text, x, y, color, size, age: 0 });
  }

  shake(amount = 10) {
    if (!this.isCalm) this.shaking = Math.max(this.shaking, amount);
  }

  light(color: string) {
    if (!this.isCalm) this.flash = { color, age: 0 };
  }

  begin(seconds: number) {
    this.time += seconds;
    const c = this.context;
    c.clearRect(0, 0, this.width, this.height);
    c.save();
    if (this.shaking > 0.3) {
      c.translate((Math.random() - 0.5) * this.shaking, (Math.random() - 0.5) * this.shaking);
      this.shaking *= Math.exp(-seconds * 9);
    } else this.shaking = 0;
  }

  /** Draws the sparks over the game. */
  end(seconds: number) {
    const c = this.context;
    for (const spark of this.sparks) {
      spark.age += seconds;
      spark.vy += 780 * seconds;
      spark.x += spark.vx * seconds;
      spark.y += spark.vy * seconds;
      const left = Math.max(0, 1 - spark.age / spark.life);
      c.save();
      c.globalAlpha = Math.min(1, left * 2);
      c.fillStyle = spark.color;
      c.translate(spark.x, spark.y);
      c.rotate(spark.spin * spark.age);
      const size = spark.size * (0.4 + 0.6 * left);
      if (spark.round) {
        c.beginPath();
        c.arc(0, 0, size / 2, 0, Math.PI * 2);
        c.fill();
      } else c.fillRect(-size / 2, -size / 2, size, size * 0.6);
      c.restore();
    }
    this.sparks = this.sparks.filter((spark) => spark.age < spark.life);
    for (const floater of this.floaters) {
      floater.age += seconds;
      const t = floater.age / 1.1;
      const grow = Math.min(1, floater.age / 0.14);
      c.save();
      c.globalAlpha = Math.max(0, Math.min(1, (1 - t) * 2.4));
      this.text(
        floater.text,
        Math.min(Math.max(floater.x, 70), this.width - 70),
        floater.y - t * 58,
        this.width * 0.9,
        Math.round(floater.size * (0.5 + grow * 0.5)),
        { color: floater.color, edge: "rgb(8 8 24 / 0.75)", weight: 900 },
      );
      c.restore();
    }
    this.floaters = this.floaters.filter((floater) => floater.age < 1.1);
    c.restore();
    if (this.flash) {
      this.flash.age += seconds;
      const left = 1 - this.flash.age / 0.35;
      if (left <= 0) this.flash = null;
      else {
        c.save();
        c.globalAlpha = left * 0.3;
        c.fillStyle = this.flash.color;
        c.fillRect(0, 0, this.width, this.height);
        c.restore();
      }
    }
  }
}

export async function loadPictures(names: string[]) {
  const pictures = new Map<string, CanvasImageSource>();
  await Promise.all(
    names.map(async (name) => {
      const image = new Image();
      image.src = artUrl(name);
      try {
        await image.decode();
        pictures.set(name, image);
      } catch {
        // The game is still played, with a simpler look.
      }
    }),
  );
  return pictures;
}

export const between = (low: number, high: number) => low + Math.random() * (high - low);
export const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high);
/** Moves towards a goal, by the same way in any number of frames. */
export const near = (value: number, goal: number, speed: number, seconds: number) =>
  goal + (value - goal) * Math.exp(-speed * seconds);

export function roundRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
