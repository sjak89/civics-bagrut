"use client";

import { BookOpen, Heart, Pause, Play, Share2 } from "lucide-react";
import * as React from "react";

import Link from "@/components/shared/link";
import { routes } from "@/config/navigation";
import { chapterHue } from "@/lib/chapter-hue";
import { cn } from "@/lib/utils";

import { fetchArt } from "./art";
import { phrasesOf } from "./captions";
import { chapterName } from "./chapters";
import type { Clip } from "./clips";
import { changeLibrary, toggleLiked, useLibrary } from "./library";
import { artOf, backOf, scenesOf } from "./scenes";
import { readySound, theVoice, timingOf } from "./sound";
import { Stage } from "./stage";

/** The mouths stop this long before the next sentence. */
const REST_MS = 230;
const LAST_REST_MS = 900;
const DOUBLE_TAP_MS = 280;
/** Watched, for the order of the next visit. */
const SEEN_SHARE = 0.8;

interface HeartMark {
  id: number;
  x: number;
  y: number;
  lean: number;
}

export function ClipSlide({
  clip,
  isActive,
  isStopped,
  onEnd,
}: {
  clip: Clip;
  isActive: boolean;
  /** Something lies over the feed, such as a game. */
  isStopped: boolean;
  /** Returns true when the feed goes on by itself. */
  onEnd: () => boolean;
}) {
  const library = useLibrary();
  const isLiked = library.liked.includes(clip.id);
  const timing = timingOf(clip.id);
  const scenes = React.useMemo(() => scenesOf(clip), [clip]);
  const phrases = React.useMemo(() => (timing ? phrasesOf(clip, timing) : []), [clip, timing]);
  const end = timing?.end ?? 30_000;

  const [isPaused, setPaused] = React.useState(false);
  const [at, setAt] = React.useState({ shot: 0, phrase: 0, word: 0, talks: false });
  const [round, setRound] = React.useState(0);
  const [hearts, setHearts] = React.useState<HeartMark[]>([]);
  const [note, setNote] = React.useState("");
  const bar = React.useRef<HTMLDivElement>(null);
  const lastTap = React.useRef<{ time: number; timer: number }>({ time: 0, timer: 0 });
  const ending = React.useRef(onEnd);
  React.useEffect(() => {
    ending.current = onEnd;
  });
  const runs = isActive && !isPaused && !isStopped;

  // The next video is on the device before the finger reaches it.
  React.useEffect(() => {
    void readySound(clip.id).catch(() => {});
    fetchArt(scenes.flatMap((scene) => [...artOf(scene), `back/${backOf(scene, clip)}`]));
  }, [clip, scenes]);

  const show = React.useCallback(() => {
    if (!timing) return;
    const time = theVoice().time;
    const shot = Math.max(
      0,
      timing.at.findLastIndex((from) => from - 90 <= time),
    );
    const phrase = Math.max(
      0,
      phrases.findLastIndex((item) => item.from - 60 <= time),
    );
    const word = Math.max(
      0,
      phrases[phrase]?.words.findLastIndex((item) => item.at - 40 <= time) ?? 0,
    );
    const spoken =
      shot + 1 < timing.at.length ? timing.at[shot + 1] - REST_MS : timing.end - LAST_REST_MS;
    const talks = time >= timing.at[shot] && time < spoken;
    setAt((now) =>
      now.shot === shot && now.phrase === phrase && now.word === word && now.talks === talks
        ? now
        : { shot, phrase, word, talks },
    );
    bar.current?.querySelectorAll<HTMLElement>("i").forEach((part, index) => {
      const from = index === 0 ? 0 : timing.at[index];
      const to = timing.at[index + 1] ?? timing.end;
      const done = Math.min(1, Math.max(0, (time - from) / (to - from)));
      part.style.setProperty("--done", `${(done * 100).toFixed(1)}%`);
    });
  }, [phrases, timing]);

  React.useEffect(() => {
    if (!isActive) return;
    const voice = theVoice();
    void voice.load(clip.id, end);
    // Coming back to a video starts it again.
    voice.seek(0);
    return () => {
      voice.pause();
      setPaused(false);
      setAt({ shot: 0, phrase: 0, word: 0, talks: false });
      setRound((count) => count + 1);
    };
  }, [isActive, clip.id, end]);

  React.useEffect(() => {
    if (!runs) return;
    const voice = theVoice();
    void voice.play();
    let frame = 0;
    let isSeen = false;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      show();
      if (!isSeen && voice.time > end * SEEN_SHARE) {
        isSeen = true;
        changeLibrary(({ seen }) => ({ seen: { ...seen, [clip.id]: (seen[clip.id] ?? 0) + 1 } }));
      }
      if (!voice.isEnded) return;
      if (ending.current()) return cancelAnimationFrame(frame);
      isSeen = false;
      voice.seek(0);
      void voice.play();
      setRound((count) => count + 1);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      voice.pause();
    };
  }, [runs, show, end, clip.id]);

  function press(event: React.MouseEvent<HTMLElement>) {
    const voice = theVoice();
    if (voice.needsPress) return voice.allow();
    const now = event.timeStamp;
    window.clearTimeout(lastTap.current.timer);
    if (now - lastTap.current.time < DOUBLE_TAP_MS) {
      const box = event.currentTarget.getBoundingClientRect();
      const mark = {
        id: now,
        x: event.clientX - box.left,
        y: event.clientY - box.top,
        lean: Math.round((((now * 7) % 40) - 20) * 10) / 10,
      };
      lastTap.current = { time: now, timer: 0 };
      toggleLiked(clip.id, true);
      navigator.vibrate?.(12);
      setHearts((marks) => [...marks.slice(-4), mark]);
      return;
    }
    // One tap pauses, once it is clear that no second one follows.
    lastTap.current = {
      time: now,
      timer: window.setTimeout(() => setPaused((paused) => !paused), DOUBLE_TAP_MS),
    };
  }

  function seek(event: React.PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (box.right - event.clientX) / box.width));
    theVoice().seek(share * end * 0.995);
    show();
  }

  async function share() {
    const url = new URL(routes.feedClip(clip.id), window.location.origin).href;
    try {
      if (navigator.share) return await navigator.share({ title: clip.title, url });
      await navigator.clipboard.writeText(url);
      setNote("הקישור הועתק");
      window.setTimeout(() => setNote(""), 1800);
    } catch {
      // The student closed the sheet of the phone.
    }
  }

  const phrase = phrases[at.phrase];
  return (
    <article
      aria-label={clip.title}
      className="feed-stage"
      style={chapterHue(clip.chapterId)}
      data-paused={!runs}
      onKeyDown={(event) => {
        if (event.key !== " " || (event.target as HTMLElement).closest("button, a")) return;
        event.preventDefault();
        setPaused((paused) => !paused);
      }}
    >
      <div aria-hidden className="absolute inset-0" onClick={press}>
        <Stage
          key={round}
          clip={clip}
          scenes={scenes}
          shot={at.shot}
          talks={at.talks && runs}
          moves={runs}
        />
        <div className="feed-shade" />
        {hearts.map(({ id, x, y, lean }) => (
          <Heart
            key={id}
            className="feed-hearts size-28 fill-current"
            style={{ left: x, top: y, "--lean": `${lean}deg` } as React.CSSProperties}
            onAnimationEnd={() => setHearts((marks) => marks.filter((mark) => mark.id !== id))}
          />
        ))}
      </div>
      {isActive && isPaused && !isStopped && (
        <div className="feed-paused">
          <span>
            <Play className="size-11 translate-x-0.5 fill-current" aria-hidden />
          </span>
        </div>
      )}

      <div className="feed-words pointer-events-none">
        <p aria-hidden className="feed-caption">
          <span className="block w-full">
            {phrase?.words.map((word, index) => (
              <React.Fragment key={`${at.phrase}-${index}`}>
                <span data-state={index < at.word ? "past" : index === at.word ? "now" : "next"}>
                  {word.text}
                </span>{" "}
              </React.Fragment>
            ))}
          </span>
        </p>
        <div>
          <p className="mb-1 w-fit rounded-full bg-[oklch(0.55_0.19_var(--hue))] px-2.5 py-0.5 text-xs font-bold [@media(height<40rem)]:hidden">
            {chapterName(clip.chapterId)}
          </p>
          <h2 className="line-clamp-2 text-[0.9375rem] leading-snug font-bold [text-shadow:0_1px_4px_rgb(0_0_0/0.9)]">
            {clip.title}
          </h2>
        </div>
      </div>

      <div className="feed-rail">
        <button
          type="button"
          aria-pressed={isLiked}
          onClick={() => {
            toggleLiked(clip.id);
            navigator.vibrate?.(8);
          }}
        >
          <Heart className={cn(isLiked && "fill-current text-[#ff3b5c]")} aria-hidden />
          אהבתי
        </button>
        <Link href={routes.lesson(clip.chapterId, clip.lessonId)}>
          <BookOpen aria-hidden />
          לשיעור
        </Link>
        <button type="button" onClick={share}>
          <Share2 aria-hidden />
          שיתוף
        </button>
        <button type="button" onClick={() => setPaused((paused) => !paused)}>
          {isPaused ? <Play aria-hidden /> : <Pause aria-hidden />}
          {isPaused ? "המשך" : "עצירה"}
        </button>
      </div>
      {note && (
        <p
          role="status"
          className="absolute inset-x-0 top-24 z-10 mx-auto w-fit rounded-full bg-black/70 px-4 py-2 text-sm font-medium"
        >
          {note}
        </p>
      )}

      <div
        ref={bar}
        className="feed-progress"
        role="slider"
        tabIndex={0}
        aria-label="המקום בסרטון"
        aria-valuemin={0}
        aria-valuemax={clip.shots.length}
        aria-valuenow={at.shot + 1}
        onKeyDown={(event) => {
          const step = event.key === "ArrowLeft" ? 1 : event.key === "ArrowRight" ? -1 : 0;
          if (!step || !timing) return;
          event.preventDefault();
          theVoice().seek(timing.at[Math.max(0, Math.min(at.shot + step, timing.at.length - 1))]);
          show();
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.dataset.held = "true";
          seek(event);
        }}
        onPointerMove={(event) => event.currentTarget.dataset.held && seek(event)}
        onPointerUp={(event) => delete event.currentTarget.dataset.held}
        onPointerCancel={(event) => delete event.currentTarget.dataset.held}
      >
        {clip.shots.map((_, index) => {
          const from = index === 0 ? 0 : (timing?.at[index] ?? index);
          const to = timing ? (timing.at[index + 1] ?? timing.end) : index + 1;
          return (
            <span key={index} style={{ flex: `${to - from} 1 0` }}>
              <i />
            </span>
          );
        })}
      </div>
    </article>
  );
}
