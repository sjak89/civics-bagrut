import type { Difficulty, PracticeMode, PracticeQuestion } from "@/types/domain";

export type ItemType = PracticeQuestion["type"];

export interface Slot {
  type: ItemType;
  /** Null for flashcards. */
  difficulty: Difficulty | null;
}

/** The order in which a mixed round takes its types, so that a short round has variety too. */
const MIX: ItemType[] = [
  "multiple-choice",
  "fill-blank",
  "open",
  "flashcard",
  "multiple-choice",
  "matching",
  "fill-blank",
  "multiple-choice",
  "open",
  "flashcard",
];
/** Without a choice of difficulty a round climbs from easy to hard. */
const CLIMB: Difficulty[] = [1, 2, 2, 3];

/** What a round of `count` items should have. */
export function planRound(
  mode: PracticeMode,
  count: number,
  difficulty: Difficulty | null,
): Slot[] {
  const seen = new Map<ItemType, number>();
  return Array.from({ length: count }, (_, index) => {
    const type =
      mode === "mixed" ? MIX[index % MIX.length] : mode === "flashcards" ? "flashcard" : mode;
    if (type === "flashcard") return { type, difficulty: null };
    const turn = seen.get(type) ?? 0;
    seen.set(type, turn + 1);
    // In a mixed round each type climbs by itself.
    const place =
      mode === "mixed" ? turn % CLIMB.length : Math.floor((index * CLIMB.length) / count);
    return { type, difficulty: difficulty ?? CLIMB[place] };
  });
}
