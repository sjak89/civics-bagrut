import { chapterHue } from "@/lib/chapter-hue";

import "./feed.css";

/** Seen while the feed opens. */
export function FeedCurtain() {
  return (
    <div className="feed" data-still>
      <div className="feed-stage grid place-items-center" style={chapterHue("human-rights")}>
        <span className="size-12 animate-spin rounded-full border-4 border-white/15 border-t-white" />
      </div>
    </div>
  );
}
