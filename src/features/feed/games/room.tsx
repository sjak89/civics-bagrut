"use client";

import { ArrowDown, Heart, RotateCcw, Star } from "lucide-react";
import { Dialog } from "radix-ui";
import * as React from "react";

import { Burst } from "@/components/shared/burst";
import { CloseButton } from "@/components/ui/close-button";
import { cn } from "@/lib/utils";

import { artUrl } from "../art";
import { getLibrary, keepScore } from "../library";
import { Sprite } from "../sprite";
import { TurnPhone } from "../turn";
import { Bank } from "./bank";
import "./games.css";
import { GAMES, type GameId, type GameInfo, type Lesson, type Run } from "./list";
import { sounds } from "./sounds";

const LESSON_MS = 3400;
const HIGHEST_STREAK = 6;

interface Shown {
  question: string | null;
  score: number;
  hearts: number;
  streak: number;
  progress: number;
}

/** The whole screen of a game: how to play, the points and the hearts around it, and the end. */
export function GameRoom({
  game,
  chapters,
  onClose,
  onNext,
}: {
  game: GameId;
  chapters: string[];
  onClose: () => void;
  onNext: () => void;
}) {
  const info: GameInfo = GAMES[game];
  const [stage, setStage] = React.useState<"how" | "play" | "end">(() =>
    getLibrary().best[game] === undefined ? "how" : "play",
  );
  const [round, setRound] = React.useState(0);
  const [result, setResult] = React.useState<{
    score: number;
    isRecord: boolean;
    lessons: Lesson[];
  }>();

  React.useEffect(() => {
    sounds.isMuted = getLibrary().isMuted;
    sounds.wake();
    return () => sounds.rest();
  }, []);

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          className="game-room"
          style={{ "--hue": info.hue } as React.CSSProperties}
          aria-describedby={undefined}
          // A swipe of a game that ends outside must not close it.
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <Dialog.Title className="sr-only">{info.title}</Dialog.Title>
          {stage === "how" && (
            <HowTo info={info} onStart={() => setStage("play")} onClose={onClose} />
          )}
          {stage === "play" && (
            <Play
              key={round}
              info={info}
              chapters={chapters}
              onClose={onClose}
              onEnd={(score, lessons) => {
                setResult({ score, lessons, isRecord: keepScore(game, score) });
                setStage("end");
              }}
            />
          )}
          {stage === "end" && result && (
            <End
              info={info}
              {...result}
              onAgain={() => {
                sounds.wake();
                setRound((count) => count + 1);
                setStage("play");
              }}
              onNext={onNext}
              onClose={onClose}
            />
          )}
          <TurnPhone />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RoomBack({ name }: { name: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already in its final size
    <img src={artUrl(`back/${name}`)} alt="" className="game-back" />
  );
}

function HowTo({
  info,
  onStart,
  onClose,
}: {
  info: GameInfo;
  onStart: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <RoomBack name={info.back} />
      <div className="game-page">
        <CloseButton onClick={onClose} className="self-end" />
        <div className="my-auto grid w-full justify-items-center gap-5">
          <Sprite name={info.art} className="game-how-art" />
          <p className="text-4xl font-black [text-shadow:0_3px_12px_rgb(0_0_0/0.6)]">
            {info.title}
          </p>
          <ol className="grid w-full gap-2.5">
            {info.how.map((step, index) => (
              <li
                key={step}
                className="game-how"
                style={{ animationDelay: `${120 + index * 110}ms` }}
              >
                <span>{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="feed-game-start"
            onClick={() => {
              sounds.wake();
              onStart();
            }}
          >
            יאללה, מתחילים
          </button>
        </div>
      </div>
    </>
  );
}

function Play({
  info,
  chapters,
  onEnd,
  onClose,
}: {
  info: GameInfo;
  chapters: string[];
  onEnd: (score: number, lessons: Lesson[]) => void;
  onClose: () => void;
}) {
  const [bank] = React.useState(() => new Bank(chapters, Date.now()));
  const [shown, setShown] = React.useState<Shown>({
    question: null,
    score: 0,
    hearts: info.hearts,
    streak: 0,
    progress: 0,
  });
  const [lesson, setLesson] = React.useState<{ id: number; lesson: Lesson } | null>(null);
  const [left, setLeft] = React.useState(info.seconds ?? 0);
  const finish = React.useRef(onEnd);
  React.useEffect(() => {
    finish.current = onEnd;
  });

  const [run] = React.useState(() => {
    // The games read these while they run, so they do not wait for React.
    const now = { score: 0, hearts: info.hearts, streak: 0, isOver: false };
    const lessons: Lesson[] = [];
    const note = (what: Lesson) => {
      if (!lessons.some((item) => item.question === what.question)) lessons.push(what);
    };
    const over = () => {
      if (now.isOver) return;
      now.isOver = true;
      // A moment to see what happened.
      window.setTimeout(() => finish.current(now.score, lessons), 900);
    };
    const made: Run = {
      ask(question) {
        setShown((old) => ({ ...old, question }));
        if (info.lessonAt === "question") setLesson(null);
      },
      right(points = 100) {
        if (now.isOver) return 0;
        const total = points + Math.min(now.streak, HIGHEST_STREAK) * 20;
        now.streak++;
        now.score += total;
        navigator.vibrate?.(10);
        setShown((old) => ({ ...old, score: now.score, streak: now.streak }));
        return total;
      },
      wrong(what, isShown) {
        if (now.isOver) return;
        now.streak = 0;
        if (info.hearts > 0) now.hearts--;
        navigator.vibrate?.([40, 40, 40]);
        if (what) {
          note(what);
          if (!isShown) setLesson({ id: performance.now(), lesson: what });
        }
        setShown((old) => ({ ...old, hearts: now.hearts, streak: 0 }));
        if (info.hearts > 0 && now.hearts <= 0) over();
      },
      note,
      bonus(points) {
        if (now.isOver) return;
        now.score += points;
        setShown((old) => ({ ...old, score: now.score }));
      },
      // Some games say this in every frame, mostly without news.
      progress: (share) =>
        setShown((old) => (old.progress === share ? old : { ...old, progress: share })),
      over,
      get streak() {
        return now.streak;
      },
      get isOver() {
        return now.isOver;
      },
    };
    return made;
  });

  React.useEffect(() => {
    void sounds.playSong();
    return () => sounds.stopSong();
  }, []);

  React.useEffect(() => {
    if (!lesson) return;
    const timer = window.setTimeout(() => setLesson(null), LESSON_MS);
    return () => window.clearTimeout(timer);
  }, [lesson]);

  const { seconds } = info;
  React.useEffect(() => {
    if (!seconds) return;
    let remaining = seconds;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden" || run.isOver) return;
      remaining--;
      setLeft(remaining);
      if (remaining <= 5 && remaining > 0) sounds.tick();
      if (remaining <= 0) run.over();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [seconds, run]);

  return (
    <>
      <RoomBack name={info.back} />
      <div className="game-area">
        <React.Suspense fallback={<span className="game-wait" />}>
          <info.Game bank={bank} run={run} />
        </React.Suspense>
      </div>
      <header className="game-top" data-game-top>
        <div className="flex items-center gap-2">
          <CloseButton onClick={onClose} aria-label="יציאה מהמשחק" />
          {seconds ? (
            <p className={cn("game-clock", left <= 5 && "text-[#ff8f9c]")} role="timer">
              {left}
            </p>
          ) : (
            <span className="game-progress" aria-hidden>
              <i style={{ width: `${shown.progress * 100}%` }} />
            </span>
          )}
          {seconds && <span className="flex-1" />}
          {info.hearts > 0 && (
            <p className="flex gap-0.5" aria-label={`נשארו ${shown.hearts} לבבות`}>
              {Array.from({ length: info.hearts }, (_, index) => (
                <Heart
                  key={index}
                  aria-hidden
                  className={cn(
                    "size-6 fill-current text-[#ff4767] transition-all duration-300",
                    index >= shown.hearts && "scale-75 fill-white/20 text-white/20",
                  )}
                />
              ))}
            </p>
          )}
          <p key={shown.score} className="game-score" aria-label={`${shown.score} נקודות`}>
            {shown.score}
          </p>
        </div>
        {shown.question && (
          <p key={shown.question} className="game-question" aria-live="polite">
            {shown.question}
          </p>
        )}
        {shown.streak >= 3 && (
          <p key={shown.streak} className="game-streak">
            רצף של {shown.streak}!
          </p>
        )}
      </header>
      {lesson && (
        <p key={lesson.id} role="status" className="game-lesson" data-at={info.lessonAt ?? "top"}>
          <span className="opacity-80">{lesson.lesson.question}</span>
          <strong>{lesson.lesson.answer}</strong>
          {lesson.lesson.why && <span>{lesson.lesson.why}</span>}
        </p>
      )}
    </>
  );
}

function End({
  info,
  score,
  isRecord,
  lessons,
  onAgain,
  onNext,
  onClose,
}: {
  info: GameInfo;
  score: number;
  isRecord: boolean;
  lessons: Lesson[];
  onAgain: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const stars = info.stars.filter((points) => score >= points).length;
  const [counted, setCounted] = React.useState(0);
  React.useEffect(() => {
    if (stars > 0) sounds.win();
    else sounds.good();
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      const share = Math.min(1, Math.max(0, (time - start) / 900));
      setCounted(Math.round(score * (1 - (1 - share) ** 3)));
      if (share < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [score, stars]);

  return (
    <>
      <RoomBack name={info.back} />
      <div className="absolute inset-0 bg-[rgb(5_5_14/0.62)]" />
      {stars >= 2 && <Burst />}
      <div className="game-page">
        <CloseButton onClick={onClose} className="shrink-0 self-end" />
        {/* What to do next stays in reach, however much there is to remember. */}
        <div className="scrollbar-none flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain mask-linear-[to_bottom,black_calc(100%-1.25rem),transparent]">
          <div className="my-auto grid w-full justify-items-center gap-3 pb-4 text-center">
            <Sprite
              name={stars >= 2 ? "game/trophy" : stars === 1 ? "obj/star" : "obj/agreement"}
              className="game-end-art"
            />
            <p className="text-3xl font-black">
              {["עוד ניסיון אחד וזה שלכם", "התחלה טובה!", "כל הכבוד!", "מושלם!"][stars]}
            </p>
            <p className="flex gap-1.5" aria-label={`${stars} מתוך 3 כוכבים`}>
              {info.stars.map((points, index) => (
                <Star
                  key={points}
                  aria-hidden
                  style={{ animationDelay: `${250 + index * 190}ms` }}
                  className={cn("game-star", index < stars && "game-star-on")}
                />
              ))}
            </p>
            <p className="text-6xl font-black text-[#ffd95e] tabular-nums">{counted}</p>
            {isRecord && stars > 0 && (
              <p className="rounded-full bg-[#ffd34d] px-4 py-1 font-black text-[#221600]">
                שיא חדש!
              </p>
            )}
            {lessons.length > 0 && (
              <div className="mt-2 w-full rounded-xl bg-black/45 p-4 text-start">
                <p className="mb-2 font-bold">כדאי לזכור לבחינה</p>
                <ul className="grid gap-2.5">
                  {lessons.slice(0, 5).map(({ question, answer, why }) => (
                    <li key={question} className="text-[0.9375rem] leading-snug">
                      <span className="block text-white/75">{question}</span>
                      <strong className="text-[#7df0b8]">{answer}</strong>
                      {why && <span className="block text-white/75">{why}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
        <div className="grid w-full shrink-0 gap-3 pt-3">
          <button type="button" onClick={onAgain} className="feed-game-start w-full justify-center">
            <RotateCcw aria-hidden />
            עוד פעם
          </button>
          <button
            type="button"
            onClick={onNext}
            className="flex h-13 items-center justify-center gap-2 rounded-full bg-white/14 text-lg font-bold"
          >
            <ArrowDown className="size-5" aria-hidden />
            לסרטון הבא
          </button>
        </div>
      </div>
    </>
  );
}
