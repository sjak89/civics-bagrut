import { ExamAudio } from "@/features/oral-exam/live/audio";
import { joinTranscript, LiveConnection } from "@/features/oral-exam/live/connection";
import { callApi } from "@/lib/api/client";

import { PcmPlayer, VOICE_RATE } from "./pcm-player";

/** One way to say something aloud. When one breaks, the caller goes on with the next. */
export interface Voice {
  /** live: the teacher's natural voice. device: the voice of the phone. silent: captions only. */
  readonly kind: "live" | "device" | "silent";
  /**
   * Says the parts in order, and tells when each of them begins. Resolves at the end, or when
   * `stop` was called. Rejects when this voice does not work.
   */
  speak(parts: string[], onPart: (index: number) => void): Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  close(): void;
}

/** Hebrew speech, in letters per second. Used only until the real length is known. */
const LETTERS_PER_SECOND = 13;
const TICK_MS = 100;
const NO_SOUND_MS = 14_000;
const MODELS = 2;

const setSession = (type: "playback" | "auto") => {
  // With "playback" an iPhone speaks also when its silent switch is on.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = type;
};

/** Which part is being said after this share of the whole. */
export function partAt(parts: string[], share: number) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  let end = 0;
  for (let i = 0; i < parts.length; i++) {
    end += parts[i].length;
    if (share * total < end) return i;
  }
  return Math.max(0, parts.length - 1);
}

/** What the teacher knows when the student asks: a lesson, or a topic of a film. */
export type VoiceSubject = { lessonId: string } | { topic: string } | null;

interface Turn {
  parts: string[];
  onPart(index: number): void;
  /** For an answer, whose words are not known before. */
  onText?(text: string): void;
  onStudentText?(text: string): void;
  onSound?(): void;
  text: string;
  studentText: string;
  part: number;
  /** Seconds of sound that arrived. */
  received: number;
  complete: boolean;
  lastEvent: number;
  /** While the student is speaking there is nothing to wait for. */
  isListening: boolean;
  resolve(): void;
  reject(error: Error): void;
}

type AnswerHandlers = Required<Pick<Turn, "onText" | "onSound">> & Pick<Turn, "onStudentText">;

/** The natural voice, through a live connection to the AI. It can also answer questions. */
export class LiveVoice implements Voice {
  readonly kind = "live";
  private player: PcmPlayer;
  private connection: LiveConnection | null = null;
  private opening: Promise<LiveConnection> | null = null;
  private microphone: ExamAudio | null = null;
  private turn: Turn | null = null;
  private closesSoon = false;
  private isPaused = false;
  private closed = false;
  private attempt = 0;
  private timer: number;

  private constructor(
    private context: AudioContext,
    private subject: VoiceSubject,
    /** The device took the sound away, for example for a phone call. */
    private onInterrupted: () => void,
  ) {
    this.player = new PcmPlayer(context, () => this.onQuiet());
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    context.addEventListener("statechange", () => {
      if (!this.closed && !this.isPaused && context.state !== "running") this.onInterrupted();
    });
  }

  /** Must be called from a click: a phone allows sound only then. */
  static start(subject: VoiceSubject, onInterrupted: () => void) {
    if (typeof AudioContext === "undefined" || typeof WebSocket === "undefined") return null;
    setSession("playback");
    const context = new AudioContext();
    void context.resume();
    const voice = new LiveVoice(context, subject, onInterrupted);
    // The connection takes a moment, so it starts before there is something to say.
    voice.connect().catch(() => {});
    return voice;
  }

  private connect() {
    if (this.connection && !this.closesSoon) return Promise.resolve(this.connection);
    this.connection?.close();
    this.connection = null;
    this.opening ??= this.open().finally(() => (this.opening = null));
    return this.opening;
  }

  private async open() {
    let failure: Error = new Error("closed");
    for (let i = 0; i < MODELS && !this.closed; i++, this.attempt++) {
      const result = await callApi<{ url: string; model: string }>("/api/voice", {
        body: { ...this.subject, attempt: this.attempt % MODELS },
      });
      if (!result.ok) {
        failure = new Error(result.message);
        if (result.status === 429) break;
        continue;
      }
      try {
        const connection: LiveConnection = await LiveConnection.open(
          result.data.url,
          result.data.model,
          {
            onAudio: (pcm) => this.onAudio(pcm),
            onExaminerText: (text) => this.onText(text),
            onStudentText: (text, isInterim) => !isInterim && this.onStudentText(text),
            onToolCall: () => {},
            onTurnComplete: () => this.onTurnComplete(),
            onGoAway: () => (this.closesSoon = true),
            onClose: (reason) => {
              if (this.connection !== connection) return;
              this.connection = null;
              if (this.turn && !this.turn.complete) this.fail(`closed: ${reason}`);
            },
          },
        );
        if (this.closed) {
          connection.close();
          break;
        }
        this.connection = connection;
        this.closesSoon = false;
        return connection;
      } catch (error) {
        failure = error as Error;
      }
    }
    throw failure;
  }

  /** Whether the voice works again, for example after the network came back. */
  async isBack() {
    try {
      this.attempt = 0;
      await this.connect();
      return this.context.state === "running";
    } catch {
      return false;
    }
  }

  private begin(
    parts: string[],
    onPart: (index: number) => void,
    send: (live: LiveConnection) => void,
    more: Partial<Turn> = {},
  ) {
    return new Promise<void>((resolve, reject) => {
      const turn: Turn = {
        parts,
        onPart,
        text: "",
        studentText: "",
        part: -1,
        received: 0,
        complete: false,
        lastEvent: Date.now(),
        isListening: false,
        resolve,
        reject,
        ...more,
      };
      this.turn = turn;
      this.connect().then(
        (live) => {
          if (this.turn !== turn) return;
          turn.lastEvent = Date.now();
          send(live);
        },
        (error: Error) => this.turn === turn && this.fail(error.message),
      );
    });
  }

  speak(parts: string[], onPart: (index: number) => void) {
    this.stop();
    return this.begin(parts, onPart, (live) => live.sendCue(`[say]\n${parts.join("\n")}`));
  }

  /** Answers a typed question aloud. */
  ask(question: string, handlers: AnswerHandlers) {
    this.stop();
    return this.begin(
      [],
      () => {},
      (live) => live.sendCue(`[question]\n${question}`),
      handlers,
    );
  }

  /**
   * Listens to a spoken question, and answers it aloud. `ready` runs when the microphone is open.
   * Must be called from a click. Rejects with a MicrophoneError when there is no microphone.
   */
  async listen(handlers: AnswerHandlers, ready: (level: () => number) => void) {
    this.stop();
    let level = 0;
    const waiting: Int16Array[] = [];
    let live: LiveConnection | null = null;
    const microphone = await ExamAudio.open({
      onFrame: (frame, loudness) => {
        level = loudness;
        if (live) live.sendAudio(frame);
        else waiting.push(frame);
      },
      onQuiet: () => {},
      onLost: () => this.fail("The microphone was taken away."),
    });
    if (this.closed) return microphone.close();
    this.microphone = microphone;
    ready(() => level);
    await this.begin(
      [],
      () => {},
      (connection) => {
        waiting.forEach((frame) => connection.sendAudio(frame));
        live = connection;
      },
      { ...handlers, isListening: true },
    ).finally(() => this.closeMicrophone());
  }

  /** The student finished the question, so there is no need to wait for silence. */
  endQuestion() {
    if (!this.turn?.isListening) return;
    this.turn.isListening = false;
    this.turn.lastEvent = Date.now();
    this.connection?.endAudio();
    // The last words may still be on their way from the microphone.
    window.setTimeout(() => this.closeMicrophone(), 300);
  }

  private closeMicrophone() {
    if (!this.microphone) return;
    this.microphone.close();
    this.microphone = null;
    setSession("playback");
    if (!this.isPaused) void this.context.resume();
  }

  private onAudio(pcm: Int16Array) {
    const { turn } = this;
    if (!turn) return;
    if (turn.received === 0) {
      turn.isListening = false;
      this.closeMicrophone();
      turn.onSound?.();
    }
    turn.lastEvent = Date.now();
    turn.received += pcm.length / VOICE_RATE;
    this.player.play(pcm);
  }
  private onText(piece: string) {
    if (!this.turn?.onText) return;
    this.turn.text = joinTranscript(this.turn.text, piece);
    this.turn.onText(this.turn.text);
  }
  private onStudentText(piece: string) {
    if (!this.turn?.onStudentText) return;
    this.turn.studentText = joinTranscript(this.turn.studentText, piece);
    this.turn.onStudentText(this.turn.studentText);
  }
  private onTurnComplete() {
    if (!this.turn) return;
    if (this.turn.received === 0) return this.fail("The turn had no sound.");
    this.turn.complete = true;
    if (!this.player.isPlaying) this.finish();
  }
  private onQuiet() {
    if (this.turn?.complete) this.finish();
  }

  private tick() {
    const { turn } = this;
    if (!turn) return;
    if (this.isPaused || turn.isListening || this.player.isPlaying) turn.lastEvent = Date.now();
    else if (Date.now() - turn.lastEvent > NO_SOUND_MS) return this.fail("No sound arrived.");
    if (turn.received === 0 || turn.parts.length === 0) return;
    const letters = turn.parts.reduce((sum, part) => sum + part.length, 0);
    const length = turn.complete
      ? turn.received
      : Math.max(turn.received, letters / LETTERS_PER_SECOND);
    const part = partAt(turn.parts, (turn.received - this.player.remaining) / length);
    if (part > turn.part) turn.onPart((turn.part = part));
  }

  private finish() {
    const { turn } = this;
    this.turn = null;
    turn?.resolve();
  }
  private fail(reason: string) {
    const { turn } = this;
    this.turn = null;
    this.player.stop();
    this.closeMicrophone();
    this.connection?.close();
    this.connection = null;
    turn?.reject(new Error(reason));
  }

  pause() {
    this.isPaused = true;
    void this.context.suspend();
  }
  resume() {
    this.isPaused = false;
    void this.context.resume();
  }
  stop() {
    this.closeMicrophone();
    this.player.stop();
    if (this.turn && !this.turn.complete && !this.opening) {
      // The rest of a sentence that is still being made would mix with the next one.
      this.connection?.close();
      this.connection = null;
      if (!this.closed) this.connect().catch(() => {});
    }
    this.finish();
    if (this.isPaused) this.resume();
  }
  close() {
    this.closed = true;
    window.clearInterval(this.timer);
    this.stop();
    this.connection?.close();
    this.connection = null;
    void this.context.close();
    setSession("auto");
  }
}

/** Says one part after the other. After a pause the current part starts again. */
abstract class PartVoice implements Voice {
  abstract readonly kind: "device" | "silent";
  private run = 0;
  private gate: { promise: Promise<void>; open(): void } | null = null;

  /** Resolves with false when it was cut short. */
  protected abstract utter(text: string): Promise<boolean>;
  protected abstract cancel(): void;

  async speak(parts: string[], onPart: (index: number) => void) {
    this.stop();
    const run = this.run;
    for (let index = 0; index < parts.length;) {
      await this.gate?.promise;
      if (run !== this.run) return;
      onPart(index);
      const isDone = await this.utter(parts[index]);
      if (run !== this.run) return;
      if (isDone) index++;
    }
  }
  pause() {
    if (this.gate) return;
    let open = () => {};
    const promise = new Promise<void>((resolve) => (open = resolve));
    this.gate = { promise, open };
    this.cancel();
  }
  resume() {
    this.gate?.open();
    this.gate = null;
  }
  stop() {
    this.run++;
    this.cancel();
    this.resume();
  }
  close() {
    this.stop();
  }
}

const hebrewVoice = () =>
  "speechSynthesis" in window
    ? window.speechSynthesis.getVoices().find((voice) => /^(he|iw)\b/i.test(voice.lang))
    : undefined;

/** The Hebrew voice that comes with the phone or the computer. */
class DeviceVoice extends PartVoice {
  readonly kind = "device";
  private end: ((isDone: boolean) => void) | null = null;

  protected utter(text: string) {
    return new Promise<boolean>((resolve) => {
      const words = new SpeechSynthesisUtterance(text);
      words.lang = "he-IL";
      words.voice = hebrewVoice() ?? null;
      // Some browsers never say that they finished.
      const limit = window.setTimeout(
        () => this.end?.(true),
        8000 + (text.length / LETTERS_PER_SECOND) * 2000,
      );
      const end = (isDone: boolean) => {
        if (this.end !== end) return;
        this.end = null;
        window.clearTimeout(limit);
        resolve(isDone);
      };
      this.end = end;
      words.onend = () => end(true);
      // Without sound the captions still need their time.
      words.onerror = () =>
        window.setTimeout(() => end(true), (text.length / LETTERS_PER_SECOND) * 1000);
      window.speechSynthesis.speak(words);
    });
  }
  protected cancel() {
    const { end } = this;
    window.speechSynthesis.cancel();
    end?.(false);
  }
}

/** Only captions, at the speed of speech. */
class SilentVoice extends PartVoice {
  readonly kind = "silent";
  private end: ((isDone: boolean) => void) | null = null;

  protected utter(text: string) {
    return new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(
        () => end(true),
        Math.max(2000, (text.length / LETTERS_PER_SECOND) * 1000),
      );
      const end = (isDone: boolean) => {
        window.clearTimeout(timer);
        this.end = null;
        resolve(isDone);
      };
      this.end = end;
    });
  }
  protected cancel() {
    this.end?.(false);
  }
}

/** Call it from a click. An iPhone lets the device speak later only if it once did so then. */
export function wakeDeviceVoice() {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.getVoices();
  const nothing = new SpeechSynthesisUtterance(" ");
  nothing.volume = 0;
  window.speechSynthesis.speak(nothing);
}

/** What to use when the natural voice does not work. */
export const fallbackVoice = (): Voice => (hebrewVoice() ? new DeviceVoice() : new SilentVoice());
