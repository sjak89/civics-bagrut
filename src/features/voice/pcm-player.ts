/** The Live API speaks in 24 kHz: 16-bit PCM, one channel. */
export const VOICE_RATE = 24_000;
/** After the voice stops, the room still echoes a little. */
const ECHO_MS = 200;

/** Plays pieces of a voice one after the other, as they arrive. */
export class PcmPlayer {
  private sources = new Set<AudioBufferSourceNode>();
  private playUntil = 0;
  private quietTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private context: AudioContext,
    /** Everything that was queued has been heard. */
    private onQuiet: () => void,
  ) {}

  play(pcm: Int16Array) {
    if (pcm.length === 0) return;
    const buffer = this.context.createBuffer(1, pcm.length, VOICE_RATE);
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
      if (this.sources.size > 0) return;
      this.quietTimer = setTimeout(() => {
        this.quietTimer = null;
        this.onQuiet();
      }, ECHO_MS);
    };
    source.start(start);
  }

  get isPlaying() {
    return this.sources.size > 0 || this.quietTimer !== null;
  }

  /** Seconds that are queued and were not heard yet. */
  get remaining() {
    return Math.max(0, this.playUntil - this.context.currentTime);
  }

  stop() {
    if (this.quietTimer) clearTimeout(this.quietTimer);
    this.quietTimer = null;
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
    }
    this.sources.clear();
    this.playUntil = 0;
  }
}
