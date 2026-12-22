import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const RATE = 48_000;
const TALK_SECONDS = 1.2;
const PAUSE_SECONDS = 1.6;

/**
 * Writes a sound file that Chromium plays into its microphone in a loop: a voice-like buzz, and
 * then silence. The tests check that real sound reaches the examiner, not what is said in it.
 */
export function writeSpeech() {
  const samples = new Int16Array(RATE * (TALK_SECONDS + PAUSE_SECONDS));
  for (let i = 0; i < RATE * TALK_SECONDS; i++) {
    const time = i / RATE;
    // A low voice with overtones, that goes up and down like syllables.
    const syllable = 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * 4 * time));
    let value = 0;
    for (let tone = 1; tone <= 12; tone++) {
      value += Math.sin(2 * Math.PI * (130 + 20 * Math.sin(5 * time)) * tone * time) / tone;
    }
    samples[i] = value * syllable * 9000;
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + samples.byteLength, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(samples.byteLength, 40);
  const folder = path.resolve("test-results/.speech");
  mkdirSync(folder, { recursive: true });
  // Every worker writes its own file, so none reads a half-written one.
  const file = path.join(folder, `${process.pid}.wav`);
  writeFileSync(file, Buffer.concat([header, Buffer.from(samples.buffer)]));
  return file;
}
