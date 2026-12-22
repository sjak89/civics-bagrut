/** The Live API takes 16 kHz sound, and answers in 24 kHz. Both are 16-bit PCM, one channel. */
const INPUT_RATE = 16_000;
const OUTPUT_RATE = 24_000;
/** Sound leaves the microphone in pieces of a tenth of a second. */
const FRAME = INPUT_RATE / 10;
/** After the examiner stops, the room still echoes a little. */
const ECHO_MS = 200;

/**
 * Runs on the audio thread. Turns the microphone's rate, which is 44.1 or 48 kHz on most devices,
 * into 16 kHz by averaging, and measures how loud it is.
 */
const WORKLET = `
class ExamMicrophone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / ${INPUT_RATE};
    this.frame = new Int16Array(${FRAME});
    this.length = 0; this.sum = 0; this.count = 0; this.place = 0; this.power = 0;
  }
  process([input]) {
    const samples = input[0];
    if (!samples) return true;
    for (const sample of samples) {
      this.sum += sample; this.count++; this.place++;
      if (this.place < this.step) continue;
      this.place -= this.step;
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = 0; this.count = 0;
      this.power += value * value;
      this.frame[this.length++] = value * 32767;
      if (this.length === ${FRAME}) {
        this.port.postMessage({ frame: this.frame, level: Math.sqrt(this.power / ${FRAME}) });
        this.length = 0; this.power = 0;
      }
    }
    return true;
  }
}
registerProcessor("exam-microphone", ExamMicrophone);
`;

export type MicrophoneProblem = "unsupported" | "denied" | "missing" | "busy";

export class MicrophoneError extends Error {
  constructor(readonly problem: MicrophoneProblem) {
    super(problem);
  }
}

/** The names that browsers give to a microphone that does not open. */
export function microphoneProblem(name: string): MicrophoneProblem {
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  return "busy";
}

interface Handlers {
  /** A tenth of a second from the microphone. `level` is between 0 and 1. */
  onFrame(frame: Int16Array, level: number): void;
  /** Everything that was queued has been heard. */
  onQuiet(): void;
  /** The device took the sound away, for a phone call or because the microphone was unplugged. */
  onLost(): void;
}

/** The microphone and the speaker of one examination. */
export class ExamAudio {
  private sources = new Set<AudioBufferSourceNode>();
  private playUntil = 0;
  private quietTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  private constructor(
    private context: AudioContext,
    private stream: MediaStream,
    private handlers: Handlers,
  ) {}

  /** Must be called from a click: an iPhone allows sound only then. */
  static async open(handlers: Handlers) {
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      throw new MicrophoneError("unsupported");
    }
    // Without this an iPhone plays the examiner quietly, or not at all in silent mode.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "play-and-record";
    const context = new AudioContext();
    const resumed = context.resume();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (error) {
      void context.close();
      throw new MicrophoneError(microphoneProblem((error as Error).name));
    }
    const audio = new ExamAudio(context, stream, handlers);
    try {
      await resumed;
      const code = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
      await context.audioWorklet.addModule(code).finally(() => URL.revokeObjectURL(code));
    } catch {
      audio.close();
      throw new MicrophoneError("busy");
    }
    audio.listen();
    return audio;
  }

  private listen() {
    const node = new AudioWorkletNode(this.context, "exam-microphone", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 1,
      channelCountMode: "explicit",
    });
    node.port.onmessage = ({ data }: MessageEvent<{ frame: Int16Array; level: number }>) => {
      if (!this.closed) this.handlers.onFrame(data.frame, data.level);
    };
    this.context.createMediaStreamSource(this.stream).connect(node);
    // Its output is silent. Safari runs only what is connected to the speaker.
    node.connect(this.context.destination);
    const lost = () => {
      if (!this.closed) this.handlers.onLost();
    };
    this.stream.getAudioTracks().forEach((track) => track.addEventListener("ended", lost));
    this.context.addEventListener("statechange", () => {
      if (this.context.state !== "running") lost();
    });
  }

  /** Adds a piece of the examiner's voice after what is already playing. */
  play(pcm: Int16Array) {
    if (this.closed || pcm.length === 0) return;
    const buffer = this.context.createBuffer(1, pcm.length, OUTPUT_RATE);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.context.destination);
    // A short head start covers small gaps in the connection.
    const start = Math.max(this.playUntil, this.context.currentTime + 0.08);
    this.playUntil = start + buffer.duration;
    if (this.quietTimer) clearTimeout(this.quietTimer);
    this.quietTimer = null;
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      if (this.sources.size > 0 || this.closed) return;
      this.quietTimer = setTimeout(() => {
        this.quietTimer = null;
        this.handlers.onQuiet();
      }, ECHO_MS);
    };
    source.start(start);
  }

  get isPlaying() {
    return this.sources.size > 0 || this.quietTimer !== null;
  }

  stopPlaying() {
    if (this.quietTimer) clearTimeout(this.quietTimer);
    this.quietTimer = null;
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
    }
    this.sources.clear();
    this.playUntil = 0;
  }

  close() {
    if (this.closed) return;
    this.stopPlaying();
    this.closed = true;
    this.stream.getTracks().forEach((track) => track.stop());
    void this.context.close();
  }
}

export function toBase64(frame: Int16Array) {
  const bytes = new Uint8Array(frame.buffer, frame.byteOffset, frame.byteLength);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromBase64(data: string) {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length & ~1);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Int16Array(bytes.buffer);
}
