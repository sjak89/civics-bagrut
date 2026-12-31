/** A short film of somebody else, shown in the player of YouTube itself. */
export interface OutsideVideo {
  id: string;
  title: string;
  channel: string;
  chapterId: string;
  /** Seconds. Only this part is played. */
  from: number;
  to: number;
}

export const VIDEOS: OutsideVideo[] = [];
