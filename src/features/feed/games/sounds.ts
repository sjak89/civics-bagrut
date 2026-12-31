import { MEDIA } from "../art";

/** The sounds of the games are made here from simple waves, so nothing has to be loaded for them. */
class Sounds {
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private song: AudioBufferSourceNode | null = null;
  private songGain: GainNode | null = null;
  isMuted = false;

  /** Call from a press. */
  wake() {
    if (typeof AudioContext === "undefined") return;
    if (!this.context) {
      this.context = new AudioContext();
      this.out = this.context.createGain();
      this.out.gain.value = 0.5;
      this.out.connect(this.context.destination);
    }
    if (this.context.state !== "running") void this.context.resume().catch(() => {});
  }

  rest() {
    this.stopSong();
    void this.context?.suspend().catch(() => {});
  }

  private tone(
    from: number,
    to: number,
    seconds: number,
    {
      type = "sine",
      gain = 0.3,
      after = 0,
    }: { type?: OscillatorType; gain?: number; after?: number } = {},
  ) {
    if (!this.context || !this.out || this.isMuted) return;
    const at = this.context.currentTime + after;
    const wave = this.context.createOscillator();
    const level = this.context.createGain();
    wave.type = type;
    wave.frequency.setValueAtTime(from, at);
    wave.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + seconds);
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(gain, at + 0.008);
    level.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    wave.connect(level).connect(this.out);
    wave.start(at);
    wave.stop(at + seconds + 0.02);
  }

  private noise(seconds: number, low: number, high: number, gain = 0.3) {
    if (!this.context || !this.out || this.isMuted) return;
    const at = this.context.currentTime;
    const length = Math.ceil(this.context.sampleRate * seconds);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(low, at);
    filter.frequency.exponentialRampToValueAtTime(high, at + seconds);
    filter.Q.value = 0.9;
    const level = this.context.createGain();
    level.gain.setValueAtTime(gain, at);
    level.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(level).connect(this.out);
    source.start(at);
  }

  /** Higher with every right answer in a row. */
  good(streak = 0) {
    const base = 523 * 2 ** (Math.min(streak, 8) / 12);
    [1, 1.26, 1.5].forEach((step, i) =>
      this.tone(base * step, base * step, 0.32, { type: "triangle", gain: 0.24, after: i * 0.065 }),
    );
  }
  bad() {
    this.tone(196, 120, 0.3, { type: "sawtooth", gain: 0.13 });
    this.tone(147, 92, 0.36, { type: "square", gain: 0.07, after: 0.05 });
  }
  pop() {
    this.tone(320, 900, 0.1, { gain: 0.3 });
    this.noise(0.05, 2600, 5000, 0.12);
  }
  coin() {
    this.tone(988, 988, 0.08, { type: "square", gain: 0.07 });
    this.tone(1319, 1319, 0.26, { type: "square", gain: 0.07, after: 0.07 });
  }
  jump() {
    this.tone(260, 620, 0.18, { type: "triangle", gain: 0.22 });
  }
  flap() {
    this.noise(0.12, 500, 1500, 0.2);
    this.tone(380, 520, 0.09, { gain: 0.1 });
  }
  swish() {
    this.noise(0.2, 900, 4800, 0.26);
  }
  hit() {
    this.tone(150, 46, 0.2, { gain: 0.5 });
    this.noise(0.09, 300, 1300, 0.34);
  }
  tick() {
    this.tone(1200, 1000, 0.04, { type: "square", gain: 0.05 });
  }
  turn() {
    this.tone(520, 700, 0.05, { type: "triangle", gain: 0.1 });
  }
  cheer() {
    this.noise(1.1, 700, 1500, 0.24);
    this.good(3);
  }
  win() {
    [523, 659, 784, 1047, 784, 1047].forEach((tone, i) =>
      this.tone(tone, tone, i === 5 ? 0.7 : 0.2, { type: "triangle", gain: 0.24, after: i * 0.11 }),
    );
  }

  async playSong() {
    if (!this.context || !this.out || this.song || this.isMuted) return;
    try {
      const response = await fetch(`${MEDIA}/sound/game.m4a`);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      if (this.song || this.isMuted) return;
      this.song = this.context.createBufferSource();
      this.song.buffer = buffer;
      this.song.loop = true;
      this.songGain = this.context.createGain();
      this.songGain.gain.value = 0.42;
      this.song.connect(this.songGain).connect(this.out);
      this.song.start();
    } catch {
      // The game has its other sounds.
    }
  }

  stopSong() {
    try {
      this.song?.stop();
    } catch {
      // It was not started yet.
    }
    this.song = null;
  }
}

export const sounds = new Sounds();
