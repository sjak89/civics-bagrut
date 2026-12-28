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
  /** What comes after this, in order, so that it can be made ready while something is heard. */
  prepare(next: string[][]): void;
  pause(): void;
  resume(): void;
  stop(): void;
  close(): void;
}

/** Hebrew speech, in letters per second. Used only until the real length is known. */
const LETTERS_PER_SECOND = 13;
const TICK_MS = 100;
const NO_SOUND_MS = 10_000;
/** The device may take the sound for a moment. After this the student has to start it again. */
const NO_DEVICE_MS = 1500;
const RETRY_MS = 2000;
/** Sound that was made stays for a while, so that going back is quick. */
const KEPT_TAKES = 8;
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

/** The sound of something that is said word for word. It is made much quicker than it is heard. */
interface Take {
  parts: string[];
  sound: Int16Array[];
  seconds: number;
  complete: boolean;
}

interface Turn {
  /** Null for an answer, whose words are not known before. */
  take: Take | null;
  onPart(index: number): void;
  onText?(text: string): void;
  onStudentText?(text: string): void;
  onSound?(): void;
  text: string;
  studentText: string;
  part: number;
  /** Seconds of sound that were given to the player. */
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
  private takes = new Map<string, Take>();
  private wanted: string[][] = [];
  /** What the AI is saying now. It may be ahead of what is heard. */
  private making: Take | null = null;
  private lastSound = 0;
  private failures = 0;
  private retryAt = 0;
  /** Turns whose sound is all here, while the AI still counts the time until they were heard. */
  private unended = 0;
  /**
   * While the student is at a question nothing is made ahead: its words would show up under the
   * answer. This ends when the film goes on.
   */
  private isAsking = false;
  private listening = 0;
  private silentSince = 0;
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
      // Often it comes back by itself. If not, `tick` tells the caller.
      if (!this.closed && !this.isPaused && context.state !== "running") {
        void context.resume().catch(() => {});
      }
    });
  }

  /** Must be called from a click: a phone allows sound only then. */
  static start(subject: VoiceSubject, onInterrupted: () => void) {
    if (typeof AudioContext === "undefined" || typeof WebSocket === "undefined") return null;
    setSession("playback");
    const context = new AudioContext();
    void context.resume().catch(() => {});
    const voice = new LiveVoice(context, subject, onInterrupted);
    // The connection takes a moment, so it starts before there is something to say.
    voice.connect().catch(() => {});
    return voice;
  }

  private connect() {
    if (this.connection && !this.closesSoon) return Promise.resolve(this.connection);
    this.disconnect();
    this.opening ??= this.open().finally(() => (this.opening = null));
    return this.opening;
  }

  private disconnect() {
    this.connection?.close();
    this.connection = null;
    this.unended = 0;
    this.isAsking = false;
  }
  /** Leaves what the AI is saying, so that it does not mix with what comes next. */
  private dropMaking() {
    if (!this.making) return;
    this.forget(this.making);
    this.making = null;
    this.disconnect();
  }
  private forget(take: Take) {
    Object.assign(take, { sound: [], seconds: 0, complete: false });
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
            onGenerated: () => {
              this.unended++;
              this.onMade();
            },
            onTurnComplete: () => {
              if (this.unended > 0) this.unended--;
              else this.onMade();
            },
            onGoAway: () => (this.closesSoon = true),
            onClose: (reason) => {
              if (this.connection !== connection) return;
              this.connection = null;
              this.unended = 0;
              if (this.making) this.failMaking(`closed: ${reason}`);
              else if (this.turn && !this.turn.take && !this.turn.complete) {
                this.fail(`closed: ${reason}`);
              }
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

  private newTurn(
    take: Take | null,
    onPart: (index: number) => void,
    more: Partial<Turn>,
    start: (turn: Turn) => void,
  ) {
    return new Promise<void>((resolve, reject) => {
      this.turn = {
        take,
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
      start(this.turn);
    });
  }

  /** Something that is not known before: an answer. */
  private answer(send: (live: LiveConnection) => void, more: Partial<Turn>) {
    return this.newTurn(
      null,
      () => {},
      more,
      (turn) =>
        this.connect().then(
          (live) => {
            if (this.turn !== turn) return;
            turn.lastEvent = Date.now();
            this.isAsking = true;
            send(live);
          },
          (error: Error) => this.turn === turn && this.fail(error.message),
        ),
    );
  }

  private takeOf(parts: string[]) {
    const key = parts.join("\n");
    const take = this.takes.get(key) ?? { parts, sound: [], seconds: 0, complete: false };
    // The last used one is the last in the map.
    this.takes.delete(key);
    this.takes.set(key, take);
    return take;
  }

  speak(parts: string[], onPart: (index: number) => void) {
    this.stop();
    this.isAsking = false;
    return this.newTurn(this.takeOf(parts), onPart, {}, (turn) => {
      const take = turn.take!;
      take.sound.forEach((pcm) => this.playIn(turn, pcm));
      turn.complete = take.complete;
      this.makeNext();
    });
  }

  prepare(next: string[][]) {
    this.wanted = next;
    const kept = new Set<Take | null | undefined>([
      ...next.map((parts) => this.takeOf(parts)),
      this.turn?.take,
      this.making,
    ]);
    for (const [key, take] of this.takes) {
      if (this.takes.size <= KEPT_TAKES) break;
      if (!kept.has(take)) this.takes.delete(key);
    }
    this.makeNext();
  }

  /** Lets the AI say the next thing that has no sound yet: first of all what is waited for. */
  private makeNext() {
    if (this.closed || this.making || (this.turn && !this.turn.take && !this.turn.complete)) return;
    const now = this.turn?.take;
    const isNeeded = now && !now.complete;
    if (!isNeeded && (this.isAsking || Date.now() < this.retryAt)) return;
    const take = isNeeded
      ? now
      : this.wanted.map((parts) => this.takeOf(parts)).find((item) => !item.complete);
    if (!take) return;
    this.making = take;
    this.lastSound = Date.now();
    this.connect().then(
      (live) => {
        if (this.making !== take) return;
        this.lastSound = Date.now();
        live.sendCue(`[say]\n${take.parts.join("\n")}`);
      },
      (error: Error) => this.making === take && this.failMaking(error.message),
    );
  }

  /** Answers a typed question aloud. */
  ask(question: string, handlers: AnswerHandlers) {
    this.stop();
    this.dropMaking();
    return this.answer((live) => live.sendCue(`[question]\n${question}`), handlers);
  }

  /**
   * Listens to a spoken question, and answers it aloud. `ready` runs when the microphone is open.
   * Must be called from a click. Rejects with a MicrophoneError when there is no microphone.
   */
  async listen(handlers: AnswerHandlers, ready: (level: () => number) => void) {
    this.stop();
    this.dropMaking();
    // The AI does not listen while it counts the time of what it said before.
    if (this.unended > 0) this.disconnect();
    // It takes a while until the microphone opens, above all when the phone asks for permission.
    this.isAsking = true;
    const listening = ++this.listening;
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
    // The student may have gone back to the lesson before the microphone opened.
    if (this.closed || listening !== this.listening) return microphone.close();
    this.microphone = microphone;
    ready(() => level);
    await this.answer(
      (connection) => {
        waiting.forEach((frame) => connection.sendAudio(frame));
        live = connection;
      },
      { ...handlers, isListening: true },
    ).finally(() => {
      if (this.microphone === microphone) this.closeMicrophone();
    });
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
    if (!this.isPaused) void this.context.resume().catch(() => {});
  }

  private onAudio(pcm: Int16Array) {
    const { turn, making } = this;
    this.lastSound = Date.now();
    if (making) {
      making.sound.push(pcm);
      making.seconds += pcm.length / VOICE_RATE;
      if (turn?.take === making) this.playIn(turn, pcm);
    } else if (turn && !turn.take) {
      if (turn.received === 0) {
        turn.isListening = false;
        this.closeMicrophone();
        turn.onSound?.();
      }
      this.playIn(turn, pcm);
    }
  }
  private playIn(turn: Turn, pcm: Int16Array) {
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
  /** The AI said everything. The student may still be hearing it. */
  private onMade() {
    const { making, turn } = this;
    if (making) {
      if (making.seconds === 0) return this.failMaking("The turn had no sound.");
      making.complete = true;
      this.making = null;
      this.failures = 0;
      if (turn?.take === making) this.completeTurn(turn);
    } else if (turn && !turn.take && !turn.isListening) {
      if (turn.received === 0) return this.fail("The turn had no sound.");
      this.completeTurn(turn);
    }
    this.makeNext();
  }
  private completeTurn(turn: Turn) {
    turn.complete = true;
    if (!this.player.isPlaying) this.finish();
  }
  private onQuiet() {
    if (this.turn?.complete) this.finish();
  }

  private tick() {
    const { turn, context } = this;
    if (this.making && !this.opening && Date.now() - this.lastSound > NO_SOUND_MS) {
      this.failMaking("No sound arrived.");
    }
    this.makeNext();
    if (!turn || turn !== this.turn) return;
    if (this.isPaused || turn.isListening || context.state === "running") this.silentSince = 0;
    else {
      this.silentSince ||= Date.now();
      if (Date.now() - this.silentSince > NO_DEVICE_MS) {
        this.silentSince = 0;
        return this.onInterrupted();
      }
    }
    if (this.isPaused || turn.isListening || turn.take || this.player.isPlaying) {
      turn.lastEvent = Date.now();
    } else if (Date.now() - turn.lastEvent > NO_SOUND_MS) return this.fail("No sound arrived.");
    if (turn.received === 0 || !turn.take) return;
    const { parts, complete, seconds } = turn.take;
    const letters = parts.reduce((sum, part) => sum + part.length, 0);
    const length = complete ? seconds : Math.max(turn.received, letters / LETTERS_PER_SECOND);
    const part = partAt(parts, (turn.received - this.player.remaining) / length);
    if (part > turn.part) turn.onPart((turn.part = part));
  }

  private finish() {
    const { turn } = this;
    this.turn = null;
    turn?.resolve();
  }
  /** What was made ahead is tried again. Only what the student waits for is a failure. */
  private failMaking(reason: string) {
    const { making, turn } = this;
    if (!making) return;
    this.dropMaking();
    this.retryAt = Date.now() + RETRY_MS * 2 ** Math.min(4, this.failures++);
    if (turn?.take === making) this.fail(reason);
  }
  private fail(reason: string) {
    const { turn } = this;
    this.turn = null;
    this.player.stop();
    this.closeMicrophone();
    this.dropMaking();
    this.disconnect();
    turn?.reject(new Error(reason));
  }

  pause() {
    this.isPaused = true;
    void this.context.suspend().catch(() => {});
  }
  resume() {
    this.isPaused = false;
    void this.context.resume().catch(() => {});
  }
  stop() {
    this.listening++;
    this.closeMicrophone();
    this.player.stop();
    // The rest of an answer that is still being made would mix with what comes next.
    if (this.turn && !this.turn.take && !this.turn.complete) this.disconnect();
    this.finish();
    if (this.isPaused) this.resume();
  }
  close() {
    this.closed = true;
    window.clearInterval(this.timer);
    this.stop();
    this.disconnect();
    void this.context.close().catch(() => {});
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
  prepare() {}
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
