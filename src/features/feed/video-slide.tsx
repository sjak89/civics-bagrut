"use client";

import type { OutsideVideo } from "./videos";

export function VideoSlide({ video }: { video: OutsideVideo; isActive: boolean }) {
  return <p>{video.title}</p>;
}
