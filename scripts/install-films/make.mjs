/**
 * Makes the two films of the install guide: `node scripts/install-films/make.mjs`.
 * It draws film.html one frame at a time, and adds the recordings in voice/ (see record.mjs).
 * Needs ffmpeg. Name one of them (iphone, android) to make only that one.
 * With --stills it only saves one picture of every step, to look at.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

import { films } from "./script.mjs";

const FPS = 30;
const GAP = 0.45;
const here = fileURLToPath(new URL(".", import.meta.url));
const out = join(here, "../../public/install");
const stillsOnly = process.argv.includes("--stills");
const temp = mkdtempSync(join(tmpdir(), "films-"));
const voiceOf = (name, index) => join(here, "voice", `${name}-${index}.mp3`);

const lengthOf = (file) =>
  Number(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "csv=p=0",
      file,
    ]),
  );

/** The moments at which the voice goes on after a breath. */
function breathsOf(file) {
  const { stderr } = spawnSync(
    "ffmpeg",
    ["-i", file, "-af", "silencedetect=n=-38dB:d=0.22", "-f", "null", "-"],
    { encoding: "utf8" },
  );
  return [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((match) => Number(match[1]));
}

/**
 * When every step begins, and when each of its captions does: at the breath that is nearest to
 * its share of the letters.
 */
function timeline(name) {
  let start = 0;
  return films[name].map((step, index) => {
    const file = voiceOf(name, index);
    const letters = step.say.join("").length;
    const spoken = existsSync(file) ? lengthOf(file) : letters / 13;
    const breaths = existsSync(file) ? breathsOf(file) : [];
    const near = (time) =>
      breaths.reduce(
        (best, at) => (Math.abs(at - time) < Math.abs(best - time) ? at : best),
        Infinity,
      );
    let before = 0;
    const lines = step.say.map((text) => {
      const guess = (before / letters) * spoken;
      const line = { text, at: before && (breaths.length > 0 ? near(guess) : guess) };
      before += text.length;
      return line;
    });
    const item = { ...step, start, length: spoken + GAP, lines };
    start += item.length;
    return item;
  });
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const wanted = Object.keys(films).filter((name) => process.argv.includes(name));
for (const name of wanted.length > 0 ? wanted : Object.keys(films)) {
  const page = await browser.newPage({ viewport: { width: 864, height: 1080 } });
  await page.goto(new URL("film.html", import.meta.url).href);
  const steps = timeline(name);
  await page.evaluate((steps) => window.setup(steps), steps);
  const total = steps.at(-1).start + steps.at(-1).length + 0.6;

  if (stillsOnly) {
    for (const [index, step] of steps.entries()) {
      await page.evaluate((t) => window.seek(t), step.start + step.length * 0.7);
      await page.screenshot({ path: join(temp, `${name}-${index}.png`) });
    }
    continue;
  }

  const silent = steps.some((_, index) => !existsSync(voiceOf(name, index)));
  if (silent) console.warn(`${name}: recordings are missing, so the film is silent.`);
  const voices = silent ? [] : steps.flatMap((_, index) => ["-i", voiceOf(name, index)]);
  const delays = steps.map(
    ({ start }, index) =>
      `[${index + 1}:a]adelay=${Math.round(start * 1000 + 150)}:all=1[v${index}]`,
  );
  const mix = `${delays.join(";")};${steps.map((_, index) => `[v${index}]`).join("")}amix=${steps.length}:normalize=0,loudnorm=I=-16:TP=-1.5,aresample=44100[a]`;
  const file = join(out, `${name}.mp4`);
  const ffmpeg = spawn(
    "ffmpeg",
    [
      ...["-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", `${FPS}`, "-i", "-"],
      ...voices,
      ...(silent
        ? []
        : ["-filter_complex", mix, "-map", "0:v", "-map", "[a]", "-c:a", "aac", "-b:a", "80k"]),
      ...["-c:v", "libx264", "-preset", "slow", "-crf", "25", "-vf", "format=yuv420p"],
      ...["-t", `${total}`, "-movflags", "+faststart", file],
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  for (let frame = 0; frame < total * FPS; frame++) {
    await page.evaluate((t) => window.seek(t), frame / FPS);
    const picture = await page.screenshot({ type: "jpeg", quality: 93 });
    if (!ffmpeg.stdin.write(picture)) await new Promise((next) => ffmpeg.stdin.once("drain", next));
  }
  ffmpeg.stdin.end();
  await new Promise((done, fail) =>
    ffmpeg.on("close", (code) => (code ? fail(new Error(`ffmpeg: ${code}`)) : done())),
  );
  // The picture that is shown before the film starts.
  await page.evaluate((t) => window.seek(t), steps[1].start + steps[1].length * 0.5);
  await page.screenshot({ path: join(out, `${name}.jpg`), type: "jpeg", quality: 80 });
  console.log(file, total.toFixed(1), "s");
}
await browser.close();
if (stillsOnly) console.log(temp);
