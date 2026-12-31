"use client";

import { Play, Trophy } from "lucide-react";

import { cn } from "@/lib/utils";

import { artUrl, tinyBack } from "./art";
import { GAMES, type GameId } from "./games/list";
import { useLibrary } from "./library";
import { Moves, Sprite } from "./sprite";

/** The invitation to a game, between the videos. */
export function GameSlide({
  game,
  isActive,
  onStart,
}: {
  game: GameId;
  isActive: boolean;
  onStart: () => void;
}) {
  const { title, invite, art, back, hue } = GAMES[game];
  const best = useLibrary().best[game];
  return (
    <article
      aria-label={`משחק: ${title}`}
      className="feed-stage"
      style={{ "--hue": hue } as React.CSSProperties}
      data-paused={!isActive}
    >
      <div className="feed-back" style={{ backgroundImage: tinyBack(back) }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already in its final size */}
        <img src={artUrl(`back/${back}`)} alt="" data-turn="0" />
      </div>
      <div className="feed-game-shade" />
      <Moves value={isActive}>
        <div className="feed-game" data-active={isActive}>
          <p className="feed-tag static! translate-0!">זמן למשחק</p>
          <div className={cn("feed-hero feed-game-hero")}>
            <span className="feed-rays" />
            <span className="feed-ring" />
            <Sprite name={art} className="feed-hero-art feed-game-art" />
          </div>
          <h2 className="feed-headline" style={{ "--size": 14 } as React.CSSProperties}>
            {title}
          </h2>
          <p className="feed-game-invite">{invite}</p>
          <button type="button" onClick={onStart} className="feed-game-start">
            <Play className="fill-current" aria-hidden />
            משחקים
          </button>
          <p className={cn("feed-game-best", !best && "invisible")}>
            <Trophy className="size-4.5" aria-hidden />
            השיא שלך: {best ?? 0}
          </p>
        </div>
      </Moves>
    </article>
  );
}
