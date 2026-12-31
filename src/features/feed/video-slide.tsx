"use client";

import { ExternalLink, Play } from "lucide-react";
import * as React from "react";

import { chapterHue } from "@/lib/chapter-hue";

import { artUrl, tinyBack } from "./art";
import { chapterName } from "./chapters";
import { Moves, Sprite } from "./sprite";
import type { OutsideVideo } from "./videos";

/**
 * A longer film from YouTube. Its player is loaded only after a press, so nobody who scrolls by
 * is seen by YouTube, and it leaves again when the student goes on.
 */
export function VideoSlide({ video, isActive }: { video: OutsideVideo; isActive: boolean }) {
  const [isOpen, setOpen] = React.useState(false);
  if (isOpen && !isActive) setOpen(false);
  const page = `https://www.youtube.com/watch?v=${video.id}`;
  return (
    <article
      aria-label={`סרטון מיוטיוב: ${video.title}`}
      className="feed-stage"
      style={chapterHue(video.chapterId)}
      data-paused={!isActive}
    >
      <div className="feed-back" style={{ backgroundImage: tinyBack(video.chapterId) }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already in its final size */}
        <img src={artUrl(`back/${video.chapterId}`)} alt="" data-turn="0" />
      </div>
      <div className="feed-game-shade" />
      <Moves value={isActive}>
        <div className="feed-game" data-active={isActive}>
          <p className="feed-tag static! translate-0!">להעמיק · {chapterName(video.chapterId)}</p>
          <div className="feed-tube">
            {isOpen ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0&hl=he`}
                title={video.title}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            ) : (
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label={`לצפות: ${video.title}`}
              >
                <Sprite name={video.art} className="feed-tube-art" />
                <span className="feed-tube-play">
                  <Play className="fill-current" aria-hidden />
                </span>
              </button>
            )}
          </div>
          <h2 className="feed-headline" style={{ "--size": 9.5 } as React.CSSProperties}>
            {video.title}
          </h2>
          <p className="feed-game-invite">סרטון של {video.channel} ביוטיוב, ארוך יותר מהשאר.</p>
          <a
            href={page}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center gap-2 rounded-full bg-white/14 px-5 font-bold"
          >
            <ExternalLink className="size-4.5" aria-hidden />
            לפתוח ביוטיוב
          </a>
        </div>
      </Moves>
    </article>
  );
}
