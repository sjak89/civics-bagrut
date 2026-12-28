/**
 * Records what the teacher says in the films of the install guide, one file for every step, into
 * voice/. It uses the same free Gemini voice as the lessons. Needs ffmpeg, and one of these:
 * GEMINI_API_KEY, or GEMINI_GATEWAY_URL with GEMINI_GATEWAY_KEY.
 * `node scripts/install-films/record.mjs [film-step ...]` records only the steps that are named.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import WebSocket from "ws";

import { films } from "./script.mjs";

const MODEL = "models/gemini-3.8-live";
const RULES = `You are the voice of a private teacher: warm, lively and clear. You are a man, and you speak only Hebrew, in natural Israeli pronunciation.
Every message is a text of a film. Read it aloud, word for word, from its beginning to its end. Say nothing before it and nothing after it, and never answer it. Speak calmly, like someone who shows a friend what to press on a phone, with a short breath between lines.`;
const { GEMINI_API_KEY, GEMINI_GATEWAY_URL, GEMINI_GATEWAY_KEY } = process.env;
const target = GEMINI_API_KEY
  ? {
      url: "https://generativelanguage.googleapis.com/v1beta",
      headers: { "x-goog-api-key": GEMINI_API_KEY },
    }
  : { url: GEMINI_GATEWAY_URL, headers: { apikey: GEMINI_GATEWAY_KEY } };

const setup = {
  model: MODEL,
  generationConfig: {
    responseModalities: ["AUDIO"],
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } },
  },
  systemInstruction: { parts: [{ text: RULES }] },
  outputAudioTranscription: {},
};

async function openToken() {
  const at = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();
  const response = await fetch(`${target.url}/auth_tokens`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...target.headers },
    body: JSON.stringify({
      uses: 1,
      newSessionExpireTime: at(1.5),
      expireTime: at(10),
      bidiGenerateContentSetup: setup,
    }),
  });
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
  return (await response.json()).name;
}

/** One turn of the voice: 16-bit PCM in 24 kHz, and the words that were heard in it. */
async function speak(text) {
  const token = await openToken();
  const socket = new WebSocket(
    `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`,
  );
  return new Promise((resolve, reject) => {
    const sound = [];
    let heard = "";
    const timer = setTimeout(() => reject(new Error("timeout")), 60_000);
    socket.on("open", () => socket.send(JSON.stringify({ setup: { model: MODEL } })));
    socket.on("error", reject);
    socket.on("close", (code, reason) => reject(new Error(`${code} ${reason}`)));
    socket.on("message", (data) => {
      const { setupComplete, serverContent } = JSON.parse(data.toString());
      if (setupComplete) {
        const turns = [{ role: "user", parts: [{ text: text }] }];
        socket.send(JSON.stringify({ clientContent: { turns, turnComplete: true } }));
      }
      for (const part of serverContent?.modelTurn?.parts ?? []) {
        if (part.inlineData?.data) sound.push(Buffer.from(part.inlineData.data, "base64"));
      }
      heard += serverContent?.outputTranscription?.text ?? "";
      if (serverContent?.turnComplete) {
        clearTimeout(timer);
        resolve({ pcm: Buffer.concat(sound), heard });
        socket.close();
      }
    });
  });
}

const folder = join(fileURLToPath(new URL(".", import.meta.url)), "voice");
mkdirSync(folder, { recursive: true });
const wanted = process.argv.slice(2);
for (const [name, steps] of Object.entries(films)) {
  for (const [index, step] of steps.entries()) {
    const id = `${name}-${index}`;
    if (wanted.length > 0 && !wanted.includes(id)) continue;
    const { pcm, heard } = await speak(step.say.join("\n"));
    // Silence at both ends is cut, so that the picture follows the words.
    const trim = "silenceremove=start_periods=1:start_threshold=-45dB";
    execFileSync(
      "ffmpeg",
      [
        ...["-y", "-v", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "-"],
        ...["-af", `${trim},areverse,${trim},areverse`, "-b:a", "96k", join(folder, `${id}.mp3`)],
      ],
      { input: pcm },
    );
    console.log(id, `${(pcm.length / 48_000).toFixed(1)}s`, heard.trim());
  }
}
