"""Turns the recorded sentences of the clips into finished sound: the voice, quiet music and effects.

    python sound.py CLIPS_JSON RAW_DIR OUT_DIR TIMINGS_JSON [clip ...]

It also finds out when every word is heard, for the captions.
"""

import hashlib
import json
import os
import re
import subprocess
import sys
import wave
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

RATE = 48000
LEAD, GAP, TAIL = 0.16, 0.2, 0.95
SHORTEST, LONGEST = 31.0, 38.0


# The voice


def read(path):
    with wave.open(path) as f:
        data = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768
        return data, f.getframerate()


def loudness(sound, rate, step=0.01):
    n = int(rate * step)
    frames = sound[: len(sound) // n * n].reshape(-1, n)
    return np.sqrt((frames**2).mean(1) + 1e-12)


def speech(sound, rate):
    """Marks the hundredths of a second in which there is a voice."""
    level = loudness(sound, rate)
    top = np.percentile(level, 95)
    loud = level > max(top * 0.045, 0.0018)
    # A single quiet moment inside a word, or a click inside a pause, does not count.
    for size, value in ((6, True), (3, False)):
        edges = np.flatnonzero(np.diff(np.r_[not value, loud == value, not value].astype(int)))
        runs = np.flatnonzero(np.diff(np.r_[False, loud != value, False].astype(int))).reshape(-1, 2)
        for a, b in runs:
            if b - a < size and a > 0 and b < len(loud):
                loud[a:b] = value
        del edges
    return loud


def tidy(sound, rate, longest=0.34):
    """Cuts the silence at both ends and shortens long pauses."""
    loud = speech(sound, rate)
    n = int(rate * 0.01)
    where = np.flatnonzero(loud)
    first, last = max(0, where[0] - 4), min(len(loud), where[-1] + 9)
    keep = np.ones(len(loud), bool)
    keep[:first] = False
    keep[last:] = False
    runs = np.flatnonzero(np.diff(np.r_[False, ~loud[first:last], False].astype(int))).reshape(-1, 2) + first
    for a, b in runs:
        extra = (b - a) - int(longest * 100)
        if extra > 0:
            middle = (a + b) // 2
            keep[middle - extra // 2 : middle - extra // 2 + extra] = False
    pieces, start = [], None
    for i in range(len(keep) + 1):
        on = i < len(keep) and keep[i]
        if on and start is None:
            start = i
        if not on and start is not None:
            pieces.append(sound[start * n : i * n].copy())
            start = None
    fade = int(rate * 0.006)
    ramp = np.linspace(0, 1, fade, dtype=np.float32)
    for piece in pieces:
        piece[:fade] *= ramp
        piece[-fade:] *= ramp[::-1]
    return np.concatenate(pieces)


def faster(sound, rate, speed):
    """Also brings the sound to the rate of the finished file."""
    chain = f"atempo={speed:.4f},aresample={RATE}" if abs(speed - 1) > 0.005 else f"aresample={RATE}"
    done = subprocess.run(
        ["ffmpeg", "-nostdin", "-v", "error", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "pipe:0", "-af", chain, "-f", "f32le", "-ar", str(RATE), "-ac", "1", "pipe:1"],
        input=sound.astype(np.float32).tobytes(), capture_output=True, check=True)  # fmt: skip
    return np.frombuffer(done.stdout, np.float32).copy()


# The words


NUMBERS = {1: 5, 2: 8, 3: 11, 4: 22}


def weight(word):
    """About how long a word takes to say, in letters."""
    digits = re.sub(r"\D", "", word)
    if digits:
        return NUMBERS.get(len(digits), 24) + 0.7 * len(re.sub(r"[^א-ת]", "", word))
    return max(1.6, len(re.sub(r"[^א-תa-zA-Z]", "", word))) + 0.8


def word_times(text, sound, rate):
    """When each word begins. Commas and points are looked for among the pauses of the voice."""
    words = text.split()
    loud = speech(sound, rate)
    where = np.flatnonzero(loud)
    begin, end = where[0], where[-1] + 1
    pauses = [(a + begin, b + begin) for a, b in np.flatnonzero(np.diff(np.r_[False, ~loud[begin:end], False].astype(int))).reshape(-1, 2) if b - a >= 9]
    weights = np.array([weight(w) for w in words])
    stops = [i for i, w in enumerate(words[:-1]) if re.search(r"[.,:?!;]$|^[–-]$", w)]
    voiced = np.cumsum(np.r_[0, loud[begin:end]])
    total = voiced[-1]
    share = np.cumsum(weights) / weights.sum()
    # The best way to give the stops, in their order, to pauses.
    cost = lambda s, p: abs(share[stops[s]] - voiced[pauses[p][0] - begin] / total) * total / 100 - min(0.5, (pauses[p][1] - pauses[p][0]) / 100) * 0.9
    S, P = len(stops), len(pauses)
    best = np.zeros((S + 1, P + 1))
    pick = np.zeros((S + 1, P + 1), int)
    for s in range(1, S + 1):
        best[s, 0] = best[s - 1, 0] + 0.35
        for p in range(1, P + 1):
            options = [best[s - 1, p - 1] + cost(s - 1, p - 1), best[s - 1, p] + 0.35, best[s, p - 1]]
            pick[s, p] = int(np.argmin(options))
            best[s, p] = options[pick[s, p]]
    anchors = [(-1, begin, begin)]
    s, p = S, P
    found = []
    while s > 0 and p > 0:
        if pick[s, p] == 0:
            found.append((stops[s - 1], *pauses[p - 1]))
            s, p = s - 1, p - 1
        elif pick[s, p] == 1:
            s -= 1
        else:
            p -= 1
    anchors += found[::-1] + [(len(words) - 1, end, end)]
    starts = []
    for (w0, _, a), (w1, b, _) in zip(anchors, anchors[1:]):
        part = weights[w0 + 1 : w1 + 1]
        inside = np.cumsum(np.r_[0, loud[a:b]])
        goal = np.r_[0, np.cumsum(part)[:-1]] / part.sum() * inside[-1]
        starts += [a + int(np.searchsorted(inside, g, "right") - 1) if g > 0 else a for g in goal]
    return [x / 100 for x in starts]


# Music and effects, made of simple waves so that nothing here belongs to anyone else.


def note(n):
    return 440 * 2 ** ((n - 69) / 12)


def shape(n, attack, fall):
    t = np.arange(n) / RATE
    return np.minimum(1, t / attack) * np.exp(-t / fall)


def pluck(f, seconds=1.3, fall=0.32):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    body = np.sin(2 * np.pi * f * t) + 0.34 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.12) + 0.14 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / 0.05)
    return body * shape(n, 0.004, fall)


def pad(freqs, seconds):
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for f in freqs:
        for d in (-0.35, 0.35):
            out += np.sin(2 * np.pi * (f + d) * t) + 0.22 * np.sin(4 * np.pi * (f + d) * t)
    ends = np.minimum(1, np.minimum(t / 0.5, (seconds - t) / 0.5))
    return out / (2 * len(freqs)) * np.sin(ends * np.pi / 2)


def kick():
    n = int(0.28 * RATE)
    t = np.arange(n) / RATE
    return np.sin(2 * np.pi * (48 * t + 62 * 0.045 * (1 - np.exp(-t / 0.045)))) * np.exp(-t / 0.09)


def hiss(seconds, low, high, fall, seed=1):
    r = np.random.default_rng(seed)
    n = int(seconds * RATE)
    band = butter(2, [low, high], "band", fs=RATE, output="sos")
    return sosfilt(band, r.standard_normal(n)) * shape(n, 0.002, fall)


# Four chords for eight bars, in keys and speeds that change from chapter to chapter.
SONGS = [
    (60, 92, ([0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 5])),
    (57, 88, ([0, 3, 7, 10], [-4, 0, 3, 7], [-9, -5, -2, 3], [-2, 2, 5, 9])),
    (62, 98, ([0, 4, 7, 9], [-5, -1, 2, 7], [-3, 0, 4, 7], [-7, -3, 0, 5])),
    (58, 84, ([0, 4, 7, 14], [-7, -3, 0, 7], [-3, 0, 4, 9], [-5, -1, 2, 7])),
    (64, 96, ([0, 3, 7, 12], [-4, 0, 3, 8], [-7, -4, 0, 3], [-2, 2, 5, 10])),
    (59, 90, ([0, 4, 7, 11], [-1, 2, 7, 11], [-3, 0, 4, 9], [-7, -3, 0, 7])),
]  # fmt: skip


def lay(track, sound, at, gain=1.0):
    a = int(at * RATE)
    b = min(len(track), a + len(sound))
    if a < b:
        track[a:b] += sound[: b - a] * gain


def music(seconds, song, seed):
    key, tempo, chords = SONGS[song % len(SONGS)]
    beat = 60 / tempo
    track = np.zeros(int((seconds + 2) * RATE))
    r = np.random.default_rng(seed)
    pattern = r.permutation([0, 1, 2, 3, 2, 1, 3, 2])
    drum, hat, clap = kick(), hiss(0.08, 7000, 13000, 0.018), hiss(0.16, 1200, 4200, 0.045, 2)
    bars = int(seconds / (4 * beat)) + 2
    for bar in range(bars):
        chord = [key + c for c in chords[bar % 4]]
        at = bar * 4 * beat
        lay(track, pad([note(c - 12) for c in chord[:3]] + [note(chord[-1])], 4 * beat + 0.4), at, 0.16)
        low = note(chord[0] - 24)
        for b, long in ((0, 0.42), (1.5, 0.2), (2, 0.36), (3.5, 0.16)):
            lay(track, pluck(low, 0.9, long) + 0.35 * pluck(low * 2, 0.9, 0.1), at + b * beat, 0.27)
        for s in range(8):
            if bar == 0 and s < 4:
                continue
            late = 0.03 * beat if s % 2 else 0
            lay(track, pluck(note(chord[pattern[s] % 4] + 12), 1.0, 0.24), at + s * beat / 2 + late, 0.12 if s % 2 else 0.17)
        if bar > 0:
            for b in (0, 2, 2.75):
                lay(track, drum, at + b * beat, 0.34)
            for b in (1, 3):
                lay(track, clap, at + b * beat, 0.16)
            for s in range(8):
                lay(track, hat, at + (s + 0.06 * (s % 2)) * beat / 2, 0.055 if s % 2 else 0.035)
    soft = butter(2, 5200, "low", fs=RATE, output="sos")
    return sosfilt(soft, track)[: int(seconds * RATE)]


def pop():
    n = int(0.14 * RATE)
    t = np.arange(n) / RATE
    return np.sin(2 * np.pi * (340 * t + 900 * t**1.6)) * shape(n, 0.003, 0.035)


def whoosh():
    r = np.random.default_rng(5)
    n = int(0.42 * RATE)
    noise = r.standard_normal(n)
    out, t = np.zeros(n), np.arange(n) / n
    for low, high, middle in ((300, 900, 0.3), (900, 2400, 0.5), (2400, 6000, 0.66)):
        out += sosfilt(butter(2, [low, high], "band", fs=RATE, output="sos"), noise) * np.exp(-(((t - middle) / 0.16) ** 2))
    return out * 0.5


def bell(notes, step=0.075, fall=0.42):
    out = np.zeros(int((len(notes) * step + 1.3) * RATE))
    for i, n in enumerate(notes):
        lay(out, pluck(note(n), 1.2, fall), i * step, 0.6)
    return out


def buzz():
    n = int(0.3 * RATE)
    t = np.arange(n) / RATE
    tone = np.sign(np.sin(2 * np.pi * 150 * t)) * 0.4 + np.sign(np.sin(2 * np.pi * 119 * t)) * 0.4
    return sosfilt(butter(2, 1100, "low", fs=RATE, output="sos"), tone) * shape(n, 0.004, 0.13)


def thud():
    return kick() * 1.2


EFFECTS = {
    "hook": (whoosh, 0.5), "number": (lambda: bell([72, 79], 0.05, 0.2), 0.32), "item": (pop, 0.5), "term": (whoosh, 0.4),
    "actor": (whoosh, 0.42), "pair": (pop, 0.4), "side": (pop, 0.45), "wrong": (buzz, 0.4), "right": (lambda: bell([76, 81, 88]), 0.34),
    "tip": (lambda: bell([79, 84, 88, 91], 0.06), 0.3),
}  # fmt: skip


def room(sound):
    """A very small room, so that the music and the effects stand behind the voice."""
    r = np.random.default_rng(11)
    n = int(0.5 * RATE)
    tail = r.standard_normal(n) * np.exp(-np.arange(n) / RATE / 0.12)
    tail = sosfilt(butter(1, 4200, "low", fs=RATE, output="sos"), tail)
    wet = fftconvolve(sound, tail / np.sqrt((tail**2).sum()))[: len(sound)]
    return sound * 0.86 + wet * 0.3


# The clip


def make(clip, song, raw, out):
    said, times, notes = [], [], []
    for i, shot in enumerate(clip["shots"]):
        path = f"{raw}/{clip['id']}.{i}"
        info = json.load(open(path + ".json"))
        if info["text"] != shot["say"]:
            raise ValueError(f"{clip['id']}.{i} was recorded with other words")
        sound, rate = read(path + ".wav")
        if not info["ok"]:
            notes.append(f"{i}: heard {info['heard']}")
        said.append((tidy(sound, rate), rate))
    length = sum(len(s) / r for s, r in said)
    around = LEAD + GAP * (len(said) - 1) + TAIL
    speed = float(np.clip(length / (LONGEST - around), 1.12, 1.28))
    if length / speed + around < SHORTEST:
        speed = max(1.0, length / (SHORTEST - around))
    at, starts, words, voice = LEAD, [], [], []
    for (sound, rate), shot in zip(said, clip["shots"]):
        sound = faster(sound, rate, speed)
        level = np.sqrt((sound[np.abs(sound) > 0.01] ** 2).mean())
        sound = sound * (0.115 / level)
        starts.append(at)
        words.append([at + w for w in word_times(shot["say"], sound, RATE)])
        voice.append((at, sound))
        at += len(sound) / RATE + GAP
    total = at - GAP + TAIL
    n = int(total * RATE)
    lead = np.zeros(n)
    for a, sound in voice:
        lay(lead, sound, a)
    lead = sosfiltfilt(butter(1, 75, "high", fs=RATE, output="sos"), lead)
    effects = np.zeros(n)
    kinds = [s["kind"] for s in clip["shots"]]
    for i, (a, kind) in enumerate(zip(starts, kinds)):
        effect, gain = EFFECTS[kind]
        lay(effects, effect(), max(0, a - 0.13), gain * 0.5)
    under = music(total, song, len(clip["id"]) + song)
    under /= np.sqrt((under**2).mean())
    # The music goes down while someone speaks, and up at the end.
    level = np.repeat(loudness(lead, RATE, 0.02), int(RATE * 0.02))
    level = np.r_[level, np.zeros(n - len(level))]
    talk = sosfiltfilt(butter(1, 1.6, "low", fs=RATE, output="sos"), (level > 0.012).astype(float))
    ends = np.minimum(1, np.minimum(np.arange(n) / RATE / 0.25, (n - np.arange(n)) / RATE / 0.7))
    mixed = lead + room(under * (0.021 - 0.0085 * np.clip(talk, 0, 1)) * ends + effects)
    os.makedirs(out, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-nostdin", "-y", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0", "-af", "acompressor=threshold=-20dB:ratio=2.2:attack=8:release=140:makeup=1.5,loudnorm=I=-15.5:TP=-1.5:LRA=8,aresample=44100", "-c:a", "aac", "-b:a", "48k", "-ac", "1", "-movflags", "+faststart", f"{out}/{clip['id']}.m4a"],
        input=mixed.astype(np.float32).tobytes(), check=True)  # fmt: skip
    ms = lambda x: int(round(x * 1000))
    timing = {"end": ms(total), "at": [ms(s) for s in starts], "words": [[ms(w) - ms(s) for w in ws] for s, ws in zip(starts, words)]}
    return clip["id"], timing, speed, notes


def game_song(out):
    """Thirty-two quick bars that join their own beginning, for behind the games."""
    key, _, chords = SONGS[0]
    SONGS.append((key + 2, 122, chords))
    beat = 60 / 122
    length = 32 * 4 * beat
    track = music(length + 4 * beat, len(SONGS) - 1, 3)
    n, over = int(length * RATE), int(4 * beat * RATE)
    # The first bar is played without drums, so the loop begins at the second one.
    whole = track[over : over + n] if len(track) >= over + n else track[-n:]
    whole = room(whole)
    whole *= 0.5 / np.abs(whole).max()
    os.makedirs(out, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-nostdin", "-y", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0", "-af", "aresample=44100", "-c:a", "aac", "-b:a", "64k", f"{out}/game.m4a"],
        input=whole.astype(np.float32).tobytes(), check=True)  # fmt: skip


if __name__ == "__main__":
    if sys.argv[1] == "song":
        game_song(sys.argv[2])
        sys.exit()
    source, raw, out, target = sys.argv[1:5]
    clips = json.load(open(source))
    chapters = list(dict.fromkeys(c["chapterId"] for c in clips))
    wanted = sys.argv[5:]
    timings = json.load(open(target)) if os.path.exists(target) else {}
    jobs = [c for c in clips if not wanted or c["id"] in wanted]
    with ProcessPoolExecutor(int(os.environ.get("FEED_THREADS", 2))) as pool:
        for done in pool.map(make, jobs, [chapters.index(c["chapterId"]) for c in jobs], [raw] * len(jobs), [out] * len(jobs)):
            name, timing, speed, notes = done
            # A phone keeps a sound for good, so a new sound needs a new address.
            timing["v"] = hashlib.md5(open(f"{out}/{name}.m4a", "rb").read()).hexdigest()[:6]
            timings[name] = timing
            print(name, f"{timing['end'] / 1000:.1f}s x{speed:.2f}", *notes, flush=True)
    ordered = {c["id"]: timings[c["id"]] for c in clips if c["id"] in timings}
    json.dump(ordered, open(target, "w"), separators=(",", ":"))
