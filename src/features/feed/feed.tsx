"use client";

import { ChevronDown, ChevronUp, Volume2, VolumeX } from "lucide-react";
import dynamic from "next/dynamic";
import * as React from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useHydrated } from "@/hooks/use-hydrated";
import { chapterHue } from "@/lib/chapter-hue";
import { cn } from "@/lib/utils";

import "./feed.css";

import { CHAPTERS, chapterName } from "./chapters";
import { ClipSlide } from "./clip-slide";
import { CLIPS } from "./clips";
import { FeedCurtain } from "./curtain";
import { GameSlide } from "./game-slide";
import { type GameId, GAME_IDS } from "./games/list";
import { changeLibrary, getLibrary, useLibrary } from "./library";
import { buildFeed, type Entry } from "./order";
import { theVoice, timingOf } from "./sound";
import { TurnPhone, useIsLying } from "./turn";
import { VideoSlide } from "./video-slide";
import { VIDEOS, type OutsideVideo } from "./videos";

const GameRoom = dynamic(() => import("./games/room").then((room) => room.GameRoom), {
  ssr: false,
});

const LIKED = "liked";
const GAMES_ONLY = "games";
/** Only clips whose sound was made. The others would be silent. */
const READY = CLIPS.filter((clip) => timingOf(clip.id));

interface Choice {
  /** A chapter, or one of the lists above. Null is everything. */
  filter: string | null;
  seed: number;
  /** What a shared link leads to. */
  first?: string;
  firstGame?: GameId;
}

function entriesFor({ filter, seed, first, firstGame }: Choice): Entry<OutsideVideo>[] {
  const { seen, liked } = getLibrary();
  if (filter === GAMES_ONLY)
    return GAME_IDS.map((game) => ({ type: "game", key: game, game, chapters: [] }));
  if (filter === LIKED)
    return liked
      .map((id) => READY.find((clip) => clip.id === id))
      .filter((clip) => clip !== undefined)
      .map((clip) => ({ type: "clip", key: clip.id, clip }));
  const inFilter = (item: { chapterId: string }) => !filter || item.chapterId === filter;
  const entries = buildFeed({
    clips: READY.filter(inFilter),
    seen,
    games: GAME_IDS,
    videos: VIDEOS.filter(inFilter),
    seed,
    first,
  });
  return firstGame
    ? [{ type: "game", key: "game-first", game: firstGame, chapters: [] }, ...entries]
    : entries;
}

function openedChoice(): Choice {
  const search = new URLSearchParams(window.location.search);
  const game = search.get("g");
  return {
    filter: null,
    seed: Date.now(),
    first: search.get("v") ?? undefined,
    firstGame: GAME_IDS.find((id) => id === game),
  };
}

export function Feed() {
  // What was watched is known only to the device, so the order is made there.
  const isReady = useHydrated();
  return isReady ? <Player /> : <FeedCurtain />;
}

function Player() {
  const library = useLibrary();
  const [choice, setChoice] = React.useState(openedChoice);
  const entries = React.useMemo(() => entriesFor(choice), [choice]);
  const [active, setActive] = React.useState(0);
  const [game, setGame] = React.useState<{ id: GameId; chapters: string[] } | null>(null);
  const [isMenuOpen, setMenuOpen] = React.useState(false);
  const [isHidden, setHidden] = React.useState(false);
  const scroller = React.useRef<HTMLDivElement>(null);
  const needsPress = React.useSyncExternalStore(
    theVoice().subscribe,
    () => theVoice().needsPress,
    () => false,
  );
  const isLying = useIsLying();
  const isStopped = game !== null || isMenuOpen || isHidden || isLying;

  React.useEffect(() => {
    theVoice().mute(library.isMuted);
  }, [library.isMuted]);

  React.useEffect(() => {
    const change = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", change);
    return () => {
      document.removeEventListener("visibilitychange", change);
      theVoice().leave();
    };
  }, []);

  // The slide that fills most of the screen is the one that plays.
  React.useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const observer = new IntersectionObserver(
      (changes) => {
        for (const change of changes)
          if (change.isIntersecting)
            setActive(Number((change.target as HTMLElement).dataset.index));
      },
      { root: box, threshold: 0.6 },
    );
    box.querySelectorAll("[data-index]").forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, [entries]);

  const goTo = React.useCallback((index: number) => {
    const box = scroller.current;
    box?.scrollTo({ top: index * box.clientHeight, behavior: "smooth" });
  }, []);

  const last = entries.length - 1;
  React.useEffect(() => {
    if (isStopped) return;
    const press = (event: KeyboardEvent) => {
      const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      goTo(Math.min(Math.max(active + step, 0), last));
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [active, last, goTo, isStopped]);

  function choose(filter: string | null) {
    setChoice((old) => ({ filter, seed: old.seed + 1 }));
    setActive(0);
    setMenuOpen(false);
    scroller.current?.scrollTo({ top: 0 });
  }

  const name =
    choice.filter === null
      ? "הכול"
      : choice.filter === LIKED
        ? "שאהבתי"
        : choice.filter === GAMES_ONLY
          ? "משחקים"
          : chapterName(choice.filter);

  return (
    <div className="feed" data-feed data-still>
      <h1 className="sr-only">פיד</h1>
      <div ref={scroller} className="feed-scroll" tabIndex={-1}>
        {entries.map((entry, index) => (
          <section key={entry.key} data-index={index} className="feed-slide">
            {Math.abs(index - active) <= 1 &&
              (entry.type === "clip" ? (
                <ClipSlide
                  clip={entry.clip}
                  isActive={index === active}
                  isStopped={isStopped}
                  onEnd={() => {
                    if (!getLibrary().goesOn || index + 1 >= entries.length) return false;
                    goTo(index + 1);
                    return true;
                  }}
                />
              ) : entry.type === "game" ? (
                <GameSlide
                  game={entry.game as GameId}
                  isActive={index === active && !isStopped}
                  onStart={() => setGame({ id: entry.game as GameId, chapters: entry.chapters })}
                />
              ) : (
                <VideoSlide video={entry.video} isActive={index === active && !isStopped} />
              ))}
          </section>
        ))}
        {entries.length === 0 && (
          <div className="feed-stage grid place-content-center gap-2 px-10 text-center">
            <p className="text-2xl font-black">עוד אין כאן סרטונים</p>
            <p className="text-white/75">לחיצה כפולה על סרטון שומרת אותו כאן.</p>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto flex max-w-[60dvh] items-center justify-between gap-3 px-3 pt-[calc(env(safe-area-inset-top)+0.6rem)] sm:pt-7">
        <Dialog open={isMenuOpen} onOpenChange={setMenuOpen}>
          <DialogTrigger className="pointer-events-auto flex h-11 min-w-0 items-center gap-1.5 rounded-full bg-black/35 ps-4 pe-3 text-[0.9375rem] font-bold backdrop-blur-md">
            <span className="truncate">{name}</span>
            <ChevronDown className="size-4.5 shrink-0" aria-hidden />
          </DialogTrigger>
          <DialogContent side="bottom" className="mx-auto max-w-lg">
            <DialogTitle>מה לראות?</DialogTitle>
            <DialogDescription className="sr-only">בחירת נושא לפיד</DialogDescription>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { id: null, label: "הכול" },
                { id: LIKED, label: "שאהבתי" },
                { id: GAMES_ONLY, label: "רק משחקים" },
              ].map(({ id, label }) => (
                <Pick key={label} isOn={choice.filter === id} onPick={() => choose(id)}>
                  {label}
                </Pick>
              ))}
            </div>
            <p className="mt-5 mb-2 text-sm font-medium text-muted-foreground">לפי פרק</p>
            <div className="grid grid-cols-2 gap-2">
              {CHAPTERS.map(([id, label]) => (
                <Pick
                  key={id}
                  isOn={choice.filter === id}
                  onPick={() => choose(id)}
                  style={chapterHue(id)}
                >
                  <span className="size-3 shrink-0 rounded-full bg-[oklch(0.68_0.2_var(--hue))]" />
                  {label}
                </Pick>
              ))}
            </div>
            <label className="mt-5 flex min-h-12 items-center justify-between gap-4 rounded-md bg-white/5 px-4">
              <span className="font-medium">מעבר לבד לסרטון הבא</span>
              <Switch
                checked={library.goesOn}
                onCheckedChange={(goesOn) => changeLibrary(() => ({ goesOn }))}
              />
            </label>
          </DialogContent>
        </Dialog>
        {needsPress && !library.isMuted && entries[active]?.type === "clip" && !isStopped ? (
          <button
            type="button"
            onClick={() => theVoice().allow()}
            className="feed-hear pointer-events-auto flex h-11 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-[0.9375rem] font-bold text-navy shadow-pop"
          >
            <Volume2 className="size-5" aria-hidden />
            לחצו כדי לשמוע
          </button>
        ) : (
          <button
            type="button"
            aria-pressed={library.isMuted}
            aria-label="השתקה"
            onClick={() => {
              theVoice().allow();
              changeLibrary(({ isMuted }) => ({ isMuted: !isMuted }));
            }}
            className="pointer-events-auto grid size-11 shrink-0 place-items-center rounded-full bg-black/35 backdrop-blur-md"
          >
            {library.isMuted ? (
              <VolumeX className="size-5" aria-hidden />
            ) : (
              <Volume2 className="size-5" aria-hidden />
            )}
          </button>
        )}
      </div>

      <div className="feed-steps">
        <button
          type="button"
          aria-label="לסרטון הקודם"
          disabled={active === 0}
          onClick={() => goTo(active - 1)}
        >
          <ChevronUp aria-hidden />
        </button>
        <button
          type="button"
          aria-label="לסרטון הבא"
          disabled={active >= last}
          onClick={() => goTo(active + 1)}
        >
          <ChevronDown aria-hidden />
        </button>
      </div>

      <TurnPhone />
      {game && (
        <GameRoom
          key={game.id}
          game={game.id}
          chapters={game.chapters}
          onClose={() => setGame(null)}
          onNext={() => {
            setGame(null);
            goTo(Math.min(active + 1, last));
          }}
        />
      )}
    </div>
  );
}

function Pick({
  isOn,
  onPick,
  style,
  children,
}: {
  isOn: boolean;
  onPick: () => void;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onPick}
      style={style}
      className={cn(
        "flex min-h-12 items-center gap-2 rounded-md bg-white/7 px-3 py-2 text-start text-[0.9375rem] leading-tight font-medium transition-[background-color,scale] active:scale-97",
        isOn && "bg-primary text-primary-foreground",
      )}
    >
      {children}
    </button>
  );
}
