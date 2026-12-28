import { MicrophoneError } from "@/features/oral-exam/live/audio";
import {
  fallbackVoice,
  LiveVoice,
  wakeDeviceVoice,
  type Voice,
  type VoiceSubject,
} from "@/features/voice/voices";
import type { ApiResult } from "@/lib/api/client";

import { isClosing, type Scene, type ShownScene } from "./scenes";

export type LessonPhase =
  /** The next scenes are still being made. */
  | "loading"
  | "speaking"
  | "paused"
  /** The teacher asked, and waits for the student. */
  | "check"
  /** The lesson stands still, and the student may ask. */
  | "asking"
  | "listening"
  | "thinking"
  | "answering"
  /** The scenes could not be made, and there is nothing to show in their place. */
  | "failed"
  | "finished";

export interface LessonSnapshot {
  phase: LessonPhase;
  scenes: Scene[];
  /** False while more scenes are on their way. */
  isWhole: boolean;
  index: number;
  beat: number;
  voice: Voice["kind"];
  /** What the student chose in a check. */
  choice: number | null;
  /** The student did not answer a check, so the teacher gave the answer. */
  isTimeUp: boolean;
  question: string;
  answer: string;
  notice: string | null;
  /** Why the scenes could not be made. */
  failure: string | null;
}

export interface Film {
  /** What the teacher knows when the student asks. */
  subject: VoiceSubject;
  /** Is shown at once, while the other scenes are being made. */
  opening: ShownScene;
  /** The scene to begin with, when the student goes on from an earlier time. */
  from?: number;
  /**
   * Makes the rest of the scenes. `isNew` asks for other ones than before. `onScenes` gets all
   * the scenes that are ready, each time that there are more of them.
   */
  load(
    isNew: boolean,
    onScenes: (scenes: Scene[], isWhole: boolean, notice?: string | null) => void,
    isStopped: () => boolean,
  ): Promise<ApiResult<null>>;
  /** Remembers which scene is shown. 0 means that the film is over. */
  keepPlace?(index: number): void;
  /**
   * Everything was explained and asked, and only the summary and the goodbye are left. Many
   * students leave there. It may happen more than once.
   */
  onSeen?(): void;
  /** Answers a question in writing, for when there is no natural voice. */
  askInWriting(question: string): Promise<ApiResult<{ answer: string }>>;
}

const GAP_MS = 250;
/** A film begins when all of it is ready. Only a slow one begins earlier, from so many scenes. */
const LONG_WAIT_MS = 15_000;
const ENOUGH_SCENES = 4;
/** How long the teacher waits for an answer before giving it, so that the film goes on. */
const ANSWER_MS = 10_000;
/** The voice is made so many scenes ahead. */
const SCENES_AHEAD = 2;
const NOTICE_MS = 9000;
const MAX_LIVE_FAILURES = 2;
const MAX_RETURNS = 4;

const microphoneMessages = {
  denied: "אין הרשאה למיקרופון. אפשר לאשר אותו בהגדרות הדפדפן, או לכתוב את השאלה.",
  missing: "לא נמצא מיקרופון. אפשר לכתוב את השאלה.",
  busy: "המיקרופון לא נפתח. אפשר לכתוב את השאלה.",
  unsupported: "הדפדפן הזה לא תומך בשאלה קולית. אפשר לכתוב את השאלה.",
};

/** What the teacher says in a scene. */
function linesOf(scene: Scene) {
  if (scene.kind !== "check") return scene.beats.map((item) => item.say);
  const options = scene.options.map((option) => option.replace(/[.\s]+$/, ""));
  return [scene.question, `${options.join(". ")}. מה דעתכם?`];
}
type CheckScene = Extract<Scene, { kind: "check" }>;
const praise = (scene: CheckScene) => ["נכון מאוד!", scene.explanation];
const solution = (scene: CheckScene) => [
  `התשובה הנכונה היא: ${scene.options[scene.correctIndex]}.`,
  scene.explanation,
];

/** Runs one spoken lesson. React only shows `snapshot`. */
export class LessonPlayer {
  private snapshot: LessonSnapshot;
  private listeners = new Set<() => void>();
  private voice: Voice;
  private liveFailures = 0;
  /** The natural voice, while another one takes its place. */
  private resting: LiveVoice | null = null;
  private returning: LiveVoice | null = null;
  private returns = 0;
  /** Changes whenever the lesson jumps, so that what was going on before stops. */
  private run = 0;
  private gate: { promise: Promise<void>; open(): void } | null = null;
  /** Changes with every new film, so that scenes of the one before do not arrive any more. */
  private making = 0;
  private madeSince = 0;
  /** The lesson, when it waits for scenes that are still being made. */
  private waiting: (() => void) | null = null;
  private phaseBefore: LessonPhase = "speaking";
  /** The film was over when the student asked. */
  private askedAtEnd = false;
  private wakeLock: { release(): Promise<void> } | null = null;
  private closed = false;
  /** How loud the student's question is, between 0 and 1. */
  level: () => number = () => 0;

  /** Must be called from a click, for the sound. */
  constructor(private film: Film) {
    wakeDeviceVoice();
    this.voice = LiveVoice.start(film.subject, () => this.pause()) ?? fallbackVoice();
    this.snapshot = {
      phase: "loading",
      scenes: [film.opening],
      isWhole: false,
      index: 0,
      beat: 0,
      voice: this.voice.kind,
      choice: null,
      isTimeUp: false,
      question: "",
      answer: "",
      notice: null,
      failure: null,
    };
    if (!film.from) this.voice.prepare([linesOf(film.opening)]);
    void this.load(false);
    document.addEventListener("visibilitychange", this.keepAwake);
    this.keepAwake();
    void this.play(film.from ?? 0);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSnapshot = () => this.snapshot;

  private update(change: Partial<LessonSnapshot>) {
    if (this.closed) return;
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((listener) => listener());
  }

  /* ---------- The scenes ---------- */

  private async load(isNew: boolean) {
    const making = ++this.making;
    this.madeSince = Date.now();
    window.setTimeout(() => making === this.making && this.waiting?.(), LONG_WAIT_MS);
    const isStopped = () => making !== this.making || this.closed;
    const result = await this.film.load(
      isNew,
      (scenes, isWhole, notice) => {
        if (isStopped()) return;
        this.update({
          scenes: [this.film.opening, ...scenes],
          isWhole,
          notice: notice ?? this.snapshot.notice,
        });
        this.waiting?.();
      },
      isStopped,
    );
    if (isStopped() || result.ok) return;
    this.update({ failure: result.message });
    this.waiting?.();
  }

  /** Whether the film can begin, and then run on without waiting. */
  private get isReady() {
    const { isWhole, scenes } = this.snapshot;
    const isLate = Date.now() - this.madeSince >= LONG_WAIT_MS;
    return isWhole || (isLate && scenes.length >= ENOUGH_SCENES);
  }

  private prepareAfter(index: number) {
    const { scenes } = this.snapshot;
    const scene = scenes[index];
    this.voice.prepare([
      ...(scene.kind === "check" ? [solution(scene), praise(scene)] : []),
      ...scenes.slice(index + 1, index + 1 + SCENES_AHEAD).map(linesOf),
    ]);
  }

  private async play(index: number, beat = 0) {
    const run = ++this.run;
    const isOver = () => run !== this.run || this.closed;
    this.voice.stop();
    this.open();
    for (; ; index++, beat = 0) {
      while (!this.snapshot.scenes[index] || !this.isReady) {
        if (this.snapshot.isWhole) return this.finish();
        if (this.snapshot.failure) return this.update({ phase: "failed" });
        this.update({ phase: "loading" });
        await new Promise<void>((resolve) => (this.waiting = resolve));
        await this.gate?.promise;
        if (isOver()) return;
      }
      this.useNaturalVoice();
      void this.tryNaturalVoice();
      const scene = this.snapshot.scenes[index];
      this.update({ phase: "speaking", index, beat, choice: null, isTimeUp: false });
      this.film.keepPlace?.(index);
      if (this.snapshot.isWhole && isClosing(this.snapshot.scenes, index)) this.film.onSeen?.();
      if (scene.kind === "check") {
        const said = this.say(linesOf(scene), () => {}, isOver);
        this.prepareAfter(index);
        await said;
        if (isOver()) return;
        this.update({ phase: "check" });
        await new Promise((resolve) => setTimeout(resolve, ANSWER_MS));
        if (!isOver()) void this.explain(scene, null);
        return;
      }
      const from = beat;
      const parts = linesOf(scene).slice(from);
      const said = this.say(parts, (part) => this.update({ beat: from + part }), isOver);
      this.prepareAfter(index);
      await said;
      if (isOver()) return;
      await new Promise((resolve) => setTimeout(resolve, GAP_MS));
      await this.gate?.promise;
      if (isOver()) return;
    }
  }

  /** Says everything, if needed with another voice from the part where this one broke. */
  private async say(parts: string[], onPart: (index: number) => void, isOver: () => boolean) {
    for (let done = 0; ;) {
      await this.gate?.promise;
      if (isOver()) return;
      const from = done;
      try {
        await this.voice.speak(parts.slice(from), (part) => {
          done = from + part;
          if (!isOver()) onPart(done);
        });
        return;
      } catch (error) {
        if (isOver()) return;
        console.warn("The teacher's voice broke:", error);
        this.changeVoice();
      }
    }
  }

  private changeVoice() {
    if (++this.liveFailures < MAX_LIVE_FAILURES) return;
    if (this.voice instanceof LiveVoice) this.resting = this.voice;
    else this.voice.close();
    this.voice = fallbackVoice();
    // It is said once, and then the picture gets its room back.
    window.setTimeout(() => this.update({ notice: null }), NOTICE_MS);
    this.update({
      voice: this.voice.kind,
      notice:
        this.voice.kind === "device"
          ? "הקול הטבעי של המורה לא זמין כרגע, ולכן השיעור ממשיך בקול של המכשיר."
          : "הקול של המורה לא זמין כרגע, ולכן השיעור ממשיך עם כתוביות. אפשר לנסות שוב מאוחר יותר.",
    });
  }

  /** After a break in the network the natural voice comes back with the next scene. */
  private async tryNaturalVoice() {
    const live = this.resting;
    if (!live || this.returns >= MAX_RETURNS) return;
    this.returns++;
    this.resting = null;
    const isBack = await live.isBack();
    if (this.closed) return live.close();
    if (isBack) this.returning = live;
    else this.resting = live;
  }
  private useNaturalVoice() {
    if (!this.returning) return;
    this.voice.close();
    this.voice = this.returning;
    this.returning = null;
    this.liveFailures = 0;
    this.update({ voice: "live", notice: null });
  }

  private finish() {
    this.update({ phase: "finished" });
    this.film.keepPlace?.(0);
    this.film.onSeen?.();
    void this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
  }

  /* ---------- What the student does ---------- */

  pause = () => {
    const { phase } = this.snapshot;
    if (phase !== "speaking" && phase !== "loading" && phase !== "answering") return;
    this.phaseBefore = phase;
    let open = () => {};
    const promise = new Promise<void>((resolve) => (open = resolve));
    this.gate = { promise, open };
    this.voice.pause();
    this.update({ phase: "paused" });
  };
  resume = () => {
    if (this.snapshot.phase !== "paused") return;
    this.update({ phase: this.phaseBefore });
    this.voice.resume();
    this.open();
  };
  private open() {
    this.gate?.open();
    this.gate = null;
  }

  goTo = (index: number) => {
    if (index < 0 || !this.snapshot.scenes[index]) return;
    this.update({ question: "", answer: "", notice: null });
    void this.play(index);
  };
  next = () => {
    // After the last scene this ends the film.
    void this.play(this.snapshot.index + 1);
  };
  back = () => this.goTo(Math.max(0, this.snapshot.index - 1));
  restart = () => this.goTo(0);

  /** Makes a new film, with other stories. */
  again = () => {
    this.update({
      scenes: this.snapshot.scenes.slice(0, 1),
      // The scene that was shown is gone.
      index: 0,
      beat: 0,
      choice: null,
      isWhole: false,
      failure: null,
    });
    void this.load(true);
    void this.play(0);
  };

  async choose(option: number) {
    const { phase, scenes, index } = this.snapshot;
    const scene = scenes[index];
    if (scene.kind !== "check" || (phase !== "check" && phase !== "speaking")) return;
    if (this.snapshot.choice !== null) return;
    await this.explain(scene, option);
  }

  /** Tells whether the answer is right, and goes on. Without an answer the teacher gives it. */
  private async explain(scene: CheckScene, option: number | null) {
    const run = ++this.run;
    const isOver = () => run !== this.run || this.closed;
    this.voice.stop();
    this.update({
      choice: option ?? scene.correctIndex,
      isTimeUp: option === null,
      phase: "speaking",
    });
    const words = option === scene.correctIndex ? praise(scene) : solution(scene);
    await this.say(words, () => {}, isOver);
    if (!isOver()) void this.play(this.snapshot.index + 1);
  }

  /** Stops the lesson for a question. `continueLesson` goes on from the same sentence. */
  stopToAsk = () => {
    this.askedAtEnd = this.snapshot.phase === "finished";
    this.run++;
    this.voice.stop();
    this.open();
    this.update({ phase: "asking", question: "", answer: "", notice: null });
  };

  async askTyped(question: string) {
    const isOver = this.beginQuestion(question);
    if (this.voice instanceof LiveVoice) {
      try {
        await this.voice.ask(question, this.answerHandlers(isOver));
        if (!isOver()) this.update({ phase: "asking" });
        return;
      } catch (error) {
        if (isOver()) return;
        console.warn("No spoken answer:", error);
        this.changeVoice();
      }
    }
    const result = await this.film.askInWriting(question);
    if (isOver()) return;
    if (!result.ok) return this.update({ phase: "asking", notice: result.message });
    this.update({ phase: "answering", answer: result.data.answer });
    await this.say([result.data.answer], () => {}, isOver);
    if (!isOver()) this.update({ phase: "asking" });
  }

  /** Must be called from a click, for the microphone. */
  async askAloud() {
    if (!(this.voice instanceof LiveVoice)) return;
    const isOver = this.beginQuestion("");
    try {
      await this.voice.listen(
        {
          ...this.answerHandlers(isOver),
          onStudentText: (question) => !isOver() && this.update({ question }),
        },
        (level) => {
          this.level = level;
          if (!isOver()) this.update({ phase: "listening" });
        },
      );
      if (!isOver()) this.update({ phase: "asking" });
    } catch (error) {
      if (isOver()) return;
      this.update({
        phase: "asking",
        notice:
          error instanceof MicrophoneError
            ? microphoneMessages[error.problem]
            : "השאלה לא נשמעה טוב. אפשר לשאול שוב, או לכתוב אותה.",
      });
    }
  }
  endQuestion = () => {
    if (this.snapshot.phase !== "listening" || !(this.voice instanceof LiveVoice)) return;
    this.update({ phase: "thinking" });
    this.voice.endQuestion();
  };

  private beginQuestion(question: string) {
    const run = ++this.run;
    this.voice.stop();
    this.update({ phase: "thinking", question, answer: "", notice: null });
    return () => run !== this.run || this.closed;
  }
  private answerHandlers(isOver: () => boolean) {
    return {
      onText: (answer: string) => !isOver() && this.update({ answer }),
      onSound: () => !isOver() && this.update({ phase: "answering" }),
    };
  }

  /** Leaves the question, whatever the teacher is doing, and goes on from the same sentence. */
  continueLesson = () => {
    const { index, beat } = this.snapshot;
    this.update({ question: "", answer: "", notice: null });
    if (this.askedAtEnd) {
      this.run++;
      this.voice.stop();
      return this.update({ phase: "finished" });
    }
    void this.play(index, beat);
  };

  private keepAwake = () => {
    if (document.visibilityState !== "visible" || this.snapshot?.phase === "finished") return;
    void (
      navigator as { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } }
    ).wakeLock
      ?.request("screen")
      .then((lock) => {
        if (this.closed) return lock.release();
        this.wakeLock = lock;
      })
      .catch(() => {});
  };

  close() {
    this.run++;
    this.closed = true;
    this.open();
    this.voice.close();
    this.resting?.close();
    this.returning?.close();
    document.removeEventListener("visibilitychange", this.keepAwake);
    void this.wakeLock?.release().catch(() => {});
  }
}
