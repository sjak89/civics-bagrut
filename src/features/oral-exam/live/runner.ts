import { callApi } from "@/lib/api/client";
import { oralExamModes, writtenOpening } from "@/features/oral-exam/modes";
import { asksAnotherQuestion } from "@/features/oral-exam/question-text";
import type { OralExamSession, OralExamState, OralExamTurn } from "@/types/domain";

import { ExamAudio, MicrophoneError, type MicrophoneProblem } from "./audio";
import { joinTranscript, LiveConnection, type ToolCall } from "./connection";

export type ExamPhase =
  /** Before the start, or before going on after a break. The clock stands still. */
  | "ready"
  | "connecting"
  | "examiner"
  | "listening"
  | "thinking"
  | "reconnecting"
  /** The sound was taken away, or the connection did not come back. The student decides. */
  | "stopped"
  | "finishing"
  | "finished";

export interface ExamProblem {
  kind: MicrophoneProblem | "connection" | "voice_off" | "interrupted" | "request" | "finish";
  message: string;
}

export interface ExamSnapshot {
  phase: ExamPhase;
  via: "voice" | "text";
  state: OralExamState;
  turns: OralExamTurn[];
  /** Words that are still being recognised. */
  interim: string;
  secondsLeft: number;
  isMuted: boolean;
  problem: ExamProblem | null;
  /** The explanation that the student asked for. */
  help: ExamHelp | null;
}

export interface ExamHelp {
  /** The question that it belongs to. */
  position: number;
  explanation: string;
  answer: string;
}

interface Turn extends OralExamTurn {
  /** What the server already has. */
  saved: string;
}

interface Connection {
  url: string;
  model: string;
  isNew: boolean;
  state: OralExamState;
}

const TICK_MS = 250;
/** Time to finish a sentence after the clock ran out. */
const GRACE_SECONDS = 30;
const RETRY_DELAYS_MS = [400, 1500, 4000, 8000];
/** After this time the student chooses whether to try again or to write. */
const CONNECT_MS = 25_000;
const CONNECT_REQUEST_MS = 10_000;
const REQUEST_MS = 8000;
/** An answer in writing is read by the AI, for up to 9 seconds. */
const ANSWER_MS = 20_000;
/** Louder than this counts as speech when we decide whether the student is silent. */
const SPEECH_LEVEL = 0.02;
const SILENCE_CUE_MS = 30_000;
/** The examiner normally answers within 3 seconds after the end of an answer. */
const NO_REPLY_MS = 14_000;
const DEAD_MS = 30_000;
const NUDGE_PAUSE_MS = 5000;
/** About ten seconds of sound, kept while a connection is replaced. */
const MAX_WAITING_FRAMES = 100;
const MAX_TURN_LENGTH = 7900;
const MAX_TURNS_SENT = 50;

const microphoneMessages: Record<MicrophoneProblem, string> = {
  denied: "אין הרשאה למיקרופון. צריך לאשר אותו בהגדרות הדפדפן לאתר הזה, ואז לנסות שוב.",
  missing: "לא נמצא מיקרופון במכשיר. אפשר לחבר אחד ולנסות שוב.",
  busy: "המיקרופון לא נפתח. אולי אפליקציה אחרת משתמשת בו.",
  unsupported: "הדפדפן הזה לא תומך בשיחה קולית. באייפון כדאי לפתוח את האתר ב־Safari מעודכן.",
};

/**
 * Runs one examination in the browser. It joins the microphone, the live examiner and the server,
 * which decides about every next question. React only shows `snapshot`.
 */
export class ExamRunner {
  private snapshot: ExamSnapshot;
  private turns: Turn[];
  private listeners = new Set<() => void>();
  private levelListeners = new Set<(level: number) => void>();

  private audio: ExamAudio | null = null;
  private live: LiveConnection | null = null;
  /** Changes when a connection is replaced, so that a late answer of an old one is ignored. */
  private generation = 0;
  private attempt = 0;
  private waitingFrames: Int16Array[] | null = null;

  private examinerTurn: Turn | null = null;
  private studentTurn: Turn | null = null;
  /** The question that the microphone was opened for. */
  private answerPosition: number;
  private isTurnComplete = true;
  /** Whether anything was heard from the examiner since it was last its turn. */
  private hasSpoken = false;
  private isDeciding = false;
  private isExplaining = false;
  /** The question that the examiner was already told to report. */
  private correctedStep = -1;
  /** The model sometimes reports one answer twice. Every report gets the same decision. */
  private openCalls: ToolCall[] = [];
  private lastDecision: Record<string, unknown> | null = null;
  private closesSoon = false;
  private isTalking = false;
  private endedByHand = false;
  /** What is written in the box and was not sent yet. */
  private draft = "";

  private elapsedMs: number;
  private lastTick = 0;
  private lastSound = 0;
  private lastExaminer = 0;
  private wasNudged = false;
  private lastNudge = 0;
  private timer: number | null = null;
  private wakeLock: { release(): Promise<void> } | null = null;

  constructor(session: OralExamSession) {
    const { turns, ...state } = session;
    this.turns = turns.map((turn) => ({ ...turn, saved: turn.text }));
    this.answerPosition = state.position;
    this.elapsedMs = state.elapsedSeconds * 1000;
    this.snapshot = {
      phase: "ready",
      via: "voice",
      state,
      turns,
      interim: "",
      secondsLeft: 0,
      isMuted: false,
      problem: null,
      help: null,
    };
    this.snapshot.secondsLeft = this.secondsLeft();
  }

  /* ---------- For React ---------- */

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSnapshot = () => this.snapshot;
  /** How loud the microphone is, ten times a second. */
  onLevel = (listener: (level: number) => void) => {
    this.levelListeners.add(listener);
    return () => this.levelListeners.delete(listener);
  };

  private update(change: Partial<ExamSnapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((listener) => listener());
  }
  private showTurns(interim = "") {
    this.update({ turns: this.turns.filter((turn) => turn.text.trim()), interim });
  }
  private get phase() {
    return this.snapshot.phase;
  }
  private get state() {
    return this.snapshot.state;
  }

  /* ---------- What the student does ---------- */

  /** Must be called from a click, for the microphone and the sound. */
  async startVoice() {
    if (this.phase !== "ready" && this.phase !== "stopped" && this.snapshot.via === "voice") return;
    this.update({ via: "voice", phase: "connecting", problem: null, isMuted: false });
    this.audio?.close();
    this.audio = null;
    try {
      this.audio = await ExamAudio.open({
        onFrame: (frame, level) => this.onFrame(frame, level),
        onQuiet: () => this.onQuiet(),
        onLost: () => this.interrupt(),
      });
    } catch (error) {
      const problem = error instanceof MicrophoneError ? error.problem : "busy";
      this.stop({ kind: problem, message: microphoneMessages[problem] });
      return;
    }
    // The page was left while the browser asked for the microphone.
    if (this.phase !== "connecting") {
      this.audio.close();
      this.audio = null;
      return;
    }
    void this.keepAwake();
    document.addEventListener("visibilitychange", this.keepAwake);
    this.startClock();
    this.attempt = 0;
    await this.connect("connecting");
  }

  /** Goes on in writing, from the same question. */
  startText() {
    this.closeVoice();
    this.examinerTurn = null;
    this.studentTurn = null;
    if (this.turns.length === 0) {
      this.addTurn("examiner", "text", writtenOpening(this.state.mode, this.state.prompt));
      void this.save();
    }
    this.update({ via: "text", phase: "listening", problem: null });
    this.showTurns();
    this.startClock();
  }

  async sendText(text: string) {
    if (this.snapshot.via !== "text" || this.phase !== "listening" || !text.trim()) return false;
    const key = crypto.randomUUID();
    const turn: Turn = {
      key,
      position: this.state.position,
      role: "student",
      via: "text",
      text: text.trim(),
      atSeconds: this.elapsed(),
      saved: text.trim(),
    };
    const unsaved = this.unsaved();
    this.turns.push(turn);
    this.update({ phase: "thinking", problem: null });
    this.showTurns();
    const result = await callApi<{ state: OralExamState; turns: OralExamTurn[] }>(
      this.path("answer"),
      {
        body: {
          text: turn.text,
          key,
          step: this.state.step,
          elapsedSeconds: this.elapsed(),
          turns: unsaved.map(toPayload),
        },
        timeoutMs: ANSWER_MS,
      },
    );
    // The clock may have ended the examination meanwhile.
    if ((this.snapshot.phase as ExamPhase) !== "thinking") return true;
    if (!result.ok) {
      this.turns = this.turns.filter((item) => item !== turn);
      this.update({
        phase: "listening",
        problem: { kind: "request", message: result.message },
      });
      this.showTurns();
      return false;
    }
    unsaved.forEach((item) => (item.saved = item.text));
    this.turns.push(...result.data.turns.map((item) => ({ ...item, saved: item.text })));
    this.update({ state: result.data.state, phase: "listening" });
    this.showTurns();
    if (result.data.state.isFinished) void this.finish();
    return true;
  }

  setDraft(text: string) {
    this.draft = text;
  }

  toggleMute() {
    this.update({ isMuted: !this.snapshot.isMuted });
    this.lastSound = Date.now();
  }

  /** The student does not want to wait until the examiner notices the silence. */
  endAnswer() {
    if (this.phase !== "listening" || !this.live) return;
    this.live.endAudio();
    this.endedByHand = true;
    this.lastSound = Date.now();
    this.update({ phase: "thinking" });
  }

  /** Shows the explanation of the answer. In a spoken examination the examiner also says it. */
  async explain() {
    const { position, step, withHelp } = this.state;
    if (!withHelp || this.phase !== "listening") return;
    const result = await callApi<ExamHelp>(this.path("help"), {
      body: { step },
      timeoutMs: REQUEST_MS,
    });
    if (this.state.position !== position) return;
    if (!result.ok) {
      this.update({ problem: { kind: "request", message: result.message } });
      return;
    }
    this.update({ help: result.data, problem: null });
    // The student may have answered meanwhile. The explanation is then only shown.
    if ((this.phase as ExamPhase) !== "listening" || !this.live) return;
    this.lastExaminer = Date.now();
    this.hasSpoken = false;
    this.update({ phase: "thinking", interim: "" });
    this.isExplaining = true;
    this.live.sendCue(`[explain] ${result.data.explanation}\n${result.data.answer}`);
  }

  async finish() {
    if (this.phase === "finishing" || this.phase === "finished") return;
    if (this.snapshot.via === "text" && this.phase === "listening" && this.draft.trim()) {
      this.addTurn("student", "text", this.draft.trim());
      this.draft = "";
    }
    this.closeVoice();
    this.stopClock();
    this.update({ phase: "finishing", problem: null, interim: "" });
    for (const delay of [0, 1500, 4000]) {
      if (delay) await sleep(delay);
      const unsaved = this.unsaved();
      const result = await callApi(this.path("finish"), {
        body: { elapsedSeconds: this.elapsed(), turns: unsaved.map(toPayload) },
        timeoutMs: REQUEST_MS,
      });
      if (result.ok) {
        this.update({ phase: "finished" });
        return;
      }
    }
    this.update({
      phase: "stopped",
      problem: {
        kind: "finish",
        message: "הבחינה לא נשלחה לבדיקה, כנראה בגלל החיבור לאינטרנט. התשובות שמורות כאן.",
      },
    });
  }

  /** The student went to another screen. What was said is still sent. */
  dispose() {
    void this.save();
    this.closeVoice();
    this.stopClock();
    if (this.phase !== "finished" && this.phase !== "finishing") this.update({ phase: "ready" });
  }

  /* ---------- The connection ---------- */

  /**
   * Opens a connection to the examiner. `quiet` replaces one that ends soon, between a question
   * and its answer: the student does not notice it, and what they say meanwhile is kept.
   */
  private async connect(phase: "connecting" | "reconnecting" | "quiet") {
    const generation = ++this.generation;
    this.live?.close();
    this.live = null;
    this.closesSoon = false;
    this.endedByHand = false;
    this.isDeciding = false;
    this.isExplaining = false;
    this.openCalls = [];
    this.lastDecision = null;
    this.hasSpoken = false;
    if (phase !== "quiet") {
      this.audio?.stopPlaying();
      this.examinerTurn = null;
      this.update({ phase, interim: "" });
    }
    this.waitingFrames = phase === "quiet" ? [] : null;
    const giveUpAt = Date.now() + CONNECT_MS;
    const saved = await this.save();
    const isCurrent = () => generation === this.generation && this.audio !== null;

    for (let tries = 0; isCurrent(); tries++) {
      if (tries > 0) {
        if (tries > RETRY_DELAYS_MS.length || Date.now() > giveUpAt) break;
        await sleep(RETRY_DELAYS_MS[tries - 1]);
        if (!saved) await this.save();
        if (!isCurrent()) return;
      }
      const result = await callApi<Connection>(this.path("connect"), {
        body: { attempt: this.attempt++ % 20 },
        timeoutMs: CONNECT_REQUEST_MS,
      });
      if (!isCurrent()) return;
      if (!result.ok) {
        // Nothing that waiting would change.
        if ([401, 404, 409, 429].includes(result.status)) {
          this.stop({ kind: "voice_off", message: result.message });
          return;
        }
        if (result.code === "voice_off" && tries >= 1) {
          this.stop({ kind: "voice_off", message: result.message });
          return;
        }
        continue;
      }
      try {
        const { url, model, isNew, state } = result.data;
        const live = await LiveConnection.open(url, model, this.liveHandlers(generation));
        if (!isCurrent()) return live.close();
        this.live = live;
        this.attempt--; // The model that worked is asked again next time.
        this.isTurnComplete = false;
        this.lastExaminer = this.lastSound = Date.now();
        this.update({ state });
        if (phase === "quiet") {
          this.waitingFrames?.forEach((frame) => live.sendAudio(frame));
          this.waitingFrames = null;
          this.isTurnComplete = true;
        } else {
          this.update({ phase: "thinking" });
          live.sendCue(isNew ? "[start]" : "[resume]");
        }
        return;
      } catch (error) {
        console.warn("The live examiner did not connect:", error);
        phase = phase === "quiet" ? "reconnecting" : phase;
        this.waitingFrames = null;
        if (isCurrent()) this.update({ phase });
      }
    }
    if (isCurrent()) {
      this.stop({
        kind: "connection",
        message: "לא הצלחנו להתחבר לבוחן. מה שנאמר עד עכשיו נשמר, והשעון עצר.",
      });
    }
  }

  private liveHandlers(generation: number) {
    /** Drops what arrives from a connection that was already replaced. */
    const current =
      <A extends unknown[]>(handler: (...args: A) => void) =>
      (...args: A) => {
        if (generation === this.generation) handler(...args);
      };
    return {
      onAudio: current((pcm: Int16Array) => {
        this.lastExaminer = Date.now();
        this.hasSpoken = true;
        this.beginExaminer();
        this.audio?.play(pcm);
      }),
      onExaminerText: current((text: string) => {
        this.beginExaminer();
        this.examinerTurn ??= this.addTurn("examiner", "voice", "");
        append(this.examinerTurn, text);
        this.showTurns();
      }),
      onStudentText: current((text: string, isInterim: boolean) => {
        if (isInterim) return this.showTurns(text);
        this.studentTurn ??= this.addTurn("student", "voice", "", this.answerPosition);
        append(this.studentTurn, text);
        this.showTurns();
      }),
      onToolCall: current((call: ToolCall) => void this.onToolCall(call)),
      onTurnComplete: current(() => {
        this.isTurnComplete = true;
        if (this.phase === "thinking" && !this.hasSpoken) this.onEmptyTurn();
        else if (!this.audio?.isPlaying) this.onQuiet();
      }),
      onGoAway: current(() => {
        this.closesSoon = true;
        this.replaceWhenPossible();
      }),
      onClose: current((reason: string) => {
        console.warn("The live connection closed:", reason);
        this.live = null;
        if (this.state.isFinished) void this.finish();
        else void this.connect("reconnecting");
      }),
    };
  }

  /** A connection lasts about 10 minutes. The best moment is before the student speaks. */
  private replaceWhenPossible() {
    const canReplace =
      this.closesSoon && this.phase === "listening" && !this.studentTurn && !this.isTalking;
    if (canReplace) void this.connect("quiet");
  }

  private async onToolCall(call: ToolCall) {
    const { live, generation } = this;
    if (!live) return;
    if (this.lastDecision) return live.answerTools([call], this.lastDecision);
    this.openCalls.push(call);
    if (this.isDeciding) return;
    this.isDeciding = true;
    this.update({ phase: "thinking" });
    // The last words of the transcript may arrive just after the examiner's decision.
    await sleep(this.studentTurn ? 150 : 700);
    const unsaved = this.unsaved();
    const texts = unsaved.map((turn) => turn.text);
    const body = {
      step: this.state.step,
      coverage: String(call.args.coverage ?? ""),
      elapsedSeconds: this.elapsed(),
      turns: unsaved.map(toPayload),
    };
    type Note = { state: OralExamState; result: Record<string, unknown> };
    let result = await callApi<Note>(this.path("note"), { body, timeoutMs: REQUEST_MS });
    if (!result.ok && (result.status === 0 || result.status >= 500)) {
      await sleep(600);
      result = await callApi<Note>(this.path("note"), { body, timeoutMs: REQUEST_MS });
    }
    if (generation !== this.generation) return;
    this.isDeciding = false;
    if (!result.ok) {
      this.stop({ kind: "connection", message: result.message });
      return;
    }
    unsaved.forEach((turn, index) => (turn.saved = texts[index]));
    this.examinerTurn = null;
    this.lastExaminer = Date.now();
    this.hasSpoken = false;
    this.update({ state: result.data.state });
    this.lastDecision = result.data.result;
    live.answerTools(this.openCalls, this.lastDecision);
    this.openCalls = [];
  }

  /* ---------- Taking turns ---------- */

  private beginExaminer() {
    this.isTurnComplete = false;
    if (this.phase === "listening" || this.phase === "thinking") {
      this.update({ phase: "examiner", interim: "" });
    }
  }

  /** The model sometimes ends its turn without a word. Without help both sides would wait. */
  private onEmptyTurn() {
    if (this.isDeciding) return;
    if (this.state.isFinished) void this.finish();
    else if (Date.now() - this.lastNudge > NUDGE_PAUSE_MS) {
      this.lastNudge = Date.now();
      this.live?.sendCue("[go on]");
    }
  }

  /** The examiner's words were heard to the end. */
  private onQuiet() {
    if (!this.isTurnComplete || !this.live || this.audio?.isPlaying) return;
    if (this.phase !== "examiner") return;
    const spoken = this.examinerTurn?.text ?? "";
    this.examinerTurn = null;
    void this.save();
    if (this.state.isFinished || this.secondsLeft() <= 0) {
      void this.finish();
      return;
    }
    if (this.wentOnAlone(spoken)) {
      this.correctedStep = this.state.step;
      this.lastExaminer = Date.now();
      this.hasSpoken = false;
      this.update({ phase: "thinking" });
      this.live.sendCue("[note]");
      return;
    }
    this.isExplaining = false;
    this.studentTurn = null;
    this.answerPosition = this.state.position;
    this.isTalking = false;
    this.endedByHand = false;
    this.wasNudged = false;
    this.hasSpoken = false;
    this.lastDecision = null;
    this.lastSound = Date.now();
    this.update({ phase: "listening" });
    this.replaceWhenPossible();
  }

  /**
   * The screen follows the server, and the server hears about an answer only from the examiner.
   * When the examiner asks something new without reporting, the two would show different questions.
   */
  private wentOnAlone(spoken: string) {
    return (
      this.lastDecision === null &&
      !this.isExplaining &&
      this.correctedStep !== this.state.step &&
      Boolean(this.studentTurn?.text.trim()) &&
      asksAnotherQuestion(spoken, this.state.prompt)
    );
  }

  private onFrame(frame: Int16Array, level: number) {
    const isOpen = this.phase === "listening" && !this.snapshot.isMuted;
    this.levelListeners.forEach((listener) => listener(isOpen ? level : 0));
    if (isOpen && level > SPEECH_LEVEL) {
      this.isTalking = true;
      this.lastSound = Date.now();
    }
    // While the examiner speaks it gets silence, so it never hears itself from the speaker.
    const heard = isOpen ? frame : new Int16Array(frame.length);
    if (this.waitingFrames) {
      this.waitingFrames.push(heard);
      if (this.waitingFrames.length > MAX_WAITING_FRAMES) this.waitingFrames.shift();
    } else if (this.live && !this.endedByHand) this.live.sendAudio(heard);
  }

  private tick = () => {
    const now = performance.now();
    if (this.isClockRunning()) this.elapsedMs += now - this.lastTick;
    this.lastTick = now;
    const secondsLeft = this.secondsLeft();
    if (Math.max(0, secondsLeft) !== this.snapshot.secondsLeft) {
      this.update({ secondsLeft: Math.max(0, secondsLeft) });
      // A microphone alone does not look like activity to the study timer.
      if (secondsLeft % 30 === 0) window.dispatchEvent(new Event("pointermove"));
    }
    const isAnswering =
      this.snapshot.via === "text" || this.isTalking || this.phase !== "listening";
    if (secondsLeft <= -GRACE_SECONDS || (secondsLeft <= 0 && !isAnswering)) {
      void this.finish();
      return;
    }
    if (this.snapshot.via === "voice" && this.live) this.watch();
  };

  /** Helps an examination that got stuck. */
  private watch() {
    const quietFor = Date.now() - Math.max(this.lastSound, this.lastExaminer);
    if (this.phase === "listening" && !this.snapshot.isMuted) {
      const hasAnswer = Boolean(this.studentTurn?.text.trim());
      if (!this.wasNudged && quietFor > (hasAnswer ? NO_REPLY_MS : SILENCE_CUE_MS)) {
        this.wasNudged = true;
        this.lastExaminer = Date.now();
        this.live?.sendCue(hasAnswer ? "[finished]" : "[silence]");
      } else if (this.wasNudged && hasAnswer && quietFor > DEAD_MS) {
        void this.connect("reconnecting");
      }
    } else if (this.phase === "thinking") {
      if (this.endedByHand && !this.studentTurn && quietFor > NO_REPLY_MS / 2) {
        // The button was pressed before anything was said.
        this.endedByHand = false;
        this.lastSound = Date.now();
        this.update({ phase: "listening" });
      } else if (quietFor > DEAD_MS) void this.connect("reconnecting");
    } else if (this.phase === "examiner" && !this.audio?.isPlaying && quietFor > DEAD_MS) {
      void this.connect("reconnecting");
    }
  }

  /** A phone call, or the microphone was taken away. An iPhone also does this in the background. */
  private interrupt() {
    if (!this.audio || this.phase === "stopped" || this.phase === "finishing") return;
    if (this.phase === "connecting" && !this.live) return;
    this.stop({
      kind: "interrupted",
      message:
        "הקול נקטע, אולי בגלל שיחה או מעבר לאפליקציה אחרת. השעון עצר, ואפשר להמשיך מאותו מקום.",
    });
  }

  private stop(problem: ExamProblem) {
    this.closeVoice();
    this.update({ phase: "stopped", problem, interim: "" });
    void this.save();
  }

  private closeVoice() {
    this.generation++;
    this.live?.close();
    this.live = null;
    this.audio?.close();
    this.audio = null;
    this.waitingFrames = null;
    document.removeEventListener("visibilitychange", this.keepAwake);
    void this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
  }

  /** Keeps the phone from locking itself, which would end the sound. Lost when the page is hidden. */
  private keepAwake = async () => {
    if (document.visibilityState !== "visible") return;
    const lock = (
      navigator as { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } }
    ).wakeLock;
    this.wakeLock = (await lock?.request("screen").catch(() => null)) ?? null;
  };

  /* ---------- The clock ---------- */

  private isClockRunning() {
    if (this.snapshot.via === "text") return ["listening", "thinking"].includes(this.phase);
    return this.live !== null || this.waitingFrames !== null;
  }
  private elapsed() {
    return Math.round(this.elapsedMs / 1000);
  }
  private secondsLeft() {
    return Math.ceil(oralExamModes[this.state.mode].maxMinutes * 60 - this.elapsedMs / 1000);
  }
  private startClock() {
    this.stopClock();
    this.lastTick = performance.now();
    this.timer = window.setInterval(this.tick, TICK_MS);
  }
  private stopClock() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  /* ---------- The transcript ---------- */

  private path(action: string) {
    return `/api/oral-exam/${this.state.id}/${action}`;
  }

  private addTurn(
    role: Turn["role"],
    via: Turn["via"],
    text: string,
    position = this.state.position,
  ) {
    const turn: Turn = {
      key: crypto.randomUUID(),
      position,
      role,
      via,
      text,
      atSeconds: this.elapsed(),
      saved: "",
    };
    this.turns.push(turn);
    return turn;
  }

  private unsaved() {
    return this.turns
      .filter((turn) => turn.text.trim() && turn.text !== turn.saved)
      .slice(0, MAX_TURNS_SENT);
  }

  /** Sends what the server does not have yet. A failure is made up for by the next time. */
  async save() {
    const turns = this.unsaved();
    if (turns.length === 0) return true;
    const texts = turns.map((turn) => turn.text);
    const result = await callApi(this.path("turns"), {
      body: { turns: turns.map(toPayload) },
      timeoutMs: REQUEST_MS,
    });
    if (result.ok) turns.forEach((turn, index) => (turn.saved = texts[index]));
    return result.ok;
  }
}

function append(turn: Turn, text: string) {
  turn.text = joinTranscript(turn.text, text).slice(0, MAX_TURN_LENGTH);
}

const toPayload = ({ key, position, role, via, text, atSeconds }: Turn) => ({
  key,
  position,
  role,
  via,
  text: text.trim(),
  atSeconds,
});

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
