import { MEDIA } from "./art";
import timings from "./content/timings.json";

export interface Timing {
  /** Milliseconds. */
  end: number;
  /** Changes with the file. */
  v?: string;
  /** When each shot begins to be said. */
  at: number[];
  /** When each word is heard, counted from the beginning of its shot. */
  words: number[][];
}

const all = timings as Record<string, Timing>;
export const timingOf = (id: string): Timing | undefined => all[id];
export const soundUrl = (id: string) => `${MEDIA}/sound/${id}.m4a?${all[id]?.v ?? 0}`;

/** The shortest sound there is. */
const NOTHING =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQQAAAAAAAAA";
const KEPT = 5;
const ready = new Map<string, Promise<string>>();

/** Brings the sound of a video to the device before it is needed. */
export function readySound(id: string) {
  const known = ready.get(id);
  if (known) return known;
  const url = fetch(soundUrl(id))
    .then((response) => {
      if (!response.ok) throw new Error(`${response.status}`);
      return response.blob();
    })
    .then((blob) => URL.createObjectURL(blob));
  ready.set(id, url);
  url.catch(() => ready.delete(id));
  for (const [old, made] of ready) {
    if (ready.size <= KEPT) break;
    if (old === id || old === voice?.id) continue;
    ready.delete(old);
    made.then((done) => URL.revokeObjectURL(done)).catch(() => {});
  }
  return url;
}

/**
 * The clock of the feed. While there is sound the sound leads, and without it (the browser did
 * not allow it yet, or it did not arrive) the same clip runs by the clock of the device.
 *
 * There is one of these, with one audio element: an iPhone lets only an element that was once
 * started by a finger go on to the next video by itself.
 */
class Voice {
  id: string | null = null;
  private audio: HTMLAudioElement | null = null;
  private end = 1;
  /** Where the clip was when `since` was read. Used without sound. */
  private from = 0;
  private since: number | null = null;
  private isLoaded = false;
  private wantsPlay = false;
  private listeners = new Set<() => void>();
  /** The browser waits for a press before it lets us be heard. */
  needsPress = false;
  isMuted = false;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  private tell() {
    this.listeners.forEach((listener) => listener());
  }

  private element() {
    if (!this.audio) {
      this.audio = new Audio();
      this.audio.preload = "auto";
      this.audio.setAttribute("playsinline", "");
    }
    return this.audio;
  }

  private get isHeard() {
    return this.isLoaded && !this.isMuted && !this.needsPress && !!this.audio && !this.audio.paused;
  }

  /** Milliseconds from the beginning of the clip. */
  get time() {
    if (this.isHeard) {
      const at = this.audio!.currentTime * 1000;
      this.from = at;
      if (this.since !== null) this.since = performance.now();
      return Math.min(at, this.end);
    }
    if (this.since === null) return this.from;
    return Math.min(this.from + performance.now() - this.since, this.end);
  }

  get isEnded() {
    return this.time >= this.end - 30 || (this.isHeard && this.audio!.ended);
  }

  /** Puts another clip in, at its beginning. */
  async load(id: string, end: number) {
    if (this.id === id) return;
    this.audio?.pause();
    this.id = id;
    this.end = end;
    this.from = 0;
    this.since = null;
    this.isLoaded = false;
    try {
      const url = await readySound(id);
      if (this.id !== id) return;
      const audio = this.element();
      audio.src = url;
      this.isLoaded = true;
      if (this.wantsPlay) void this.play();
    } catch {
      // The clip goes on with its captions.
    }
  }

  async play() {
    this.wantsPlay = true;
    const at = this.time;
    this.from = at;
    this.since = performance.now();
    if (!this.isLoaded || this.isMuted) return;
    const audio = this.element();
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    // An iPhone is heard then also when its silent switch is on.
    if (session) session.type = "playback";
    if (Math.abs(audio.currentTime * 1000 - at) > 120) audio.currentTime = at / 1000;
    const id = this.id;
    try {
      await audio.play();
      if (this.id !== id || !this.wantsPlay) return audio.pause();
      if (this.needsPress) {
        this.needsPress = false;
        this.tell();
      }
    } catch (error) {
      if ((error as DOMException).name !== "NotAllowedError" || this.needsPress) return;
      this.needsPress = true;
      this.tell();
    }
  }

  pause() {
    this.wantsPlay = false;
    this.from = this.time;
    this.since = null;
    this.audio?.pause();
  }

  seek(ms: number) {
    this.from = Math.max(0, Math.min(ms, this.end));
    if (this.since !== null) this.since = performance.now();
    if (this.isLoaded && this.audio) this.audio.currentTime = this.from / 1000;
  }

  mute(muted: boolean) {
    const at = this.time;
    this.isMuted = muted;
    this.from = at;
    if (this.since !== null) this.since = performance.now();
    if (muted) this.audio?.pause();
    else if (this.wantsPlay) void this.play();
    this.tell();
  }

  /** Call from a press: from now on the browser lets the videos be heard. */
  allow() {
    if (!this.needsPress) return;
    if (this.isLoaded && this.wantsPlay) return void this.play();
    // Nothing to be heard yet, but the element itself has to be started by the press.
    const audio = this.element();
    audio.src = NOTHING;
    audio
      .play()
      .then(() => {
        this.needsPress = false;
        this.tell();
        if (this.wantsPlay) void this.play();
      })
      .catch(() => {});
  }

  leave() {
    this.pause();
    this.audio?.removeAttribute("src");
    this.id = null;
    this.isLoaded = false;
  }
}

let voice: Voice | null = null;
/** Only in the browser. */
export function theVoice() {
  return (voice ??= new Voice());
}
