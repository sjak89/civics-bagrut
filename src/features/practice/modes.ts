import {
  ArrowLeftRight,
  Layers,
  ListChecks,
  PencilLine,
  Shuffle,
  TextCursorInput,
  type LucideIcon,
} from "lucide-react";

import type { Difficulty, PracticeFocus, PracticeMode, RubricDimension } from "@/types/domain";

export interface PracticeModeInfo {
  mode: PracticeMode;
  title: string;
  description: string;
  icon: LucideIcon;
}

export const practiceModes: PracticeModeInfo[] = [
  {
    mode: "mixed",
    title: "תרגול מעורב",
    description: "מכל הסוגים, בסדר אקראי",
    icon: Shuffle,
  },
  {
    mode: "multiple-choice",
    title: "שאלות סגורות",
    description: "תשובה אחת מתוך ארבע",
    icon: ListChecks,
  },
  {
    mode: "open",
    title: "שאלות פתוחות",
    description: "ה־AI בודק ונותן ציון",
    icon: PencilLine,
  },
  {
    mode: "matching",
    title: "התאמה",
    description: "מושגים והגדרות",
    icon: ArrowLeftRight,
  },
  {
    mode: "fill-blank",
    title: "השלמת משפטים",
    description: "כותבים את המושג החסר",
    icon: TextCursorInput,
  },
  {
    mode: "flashcards",
    title: "כרטיסיות",
    description: "חזרה בזמן הנכון",
    icon: Layers,
  },
];

export function findPracticeMode(value: string | undefined) {
  return practiceModes.find((item) => item.mode === value) ?? null;
}

export const difficultyNames: Record<Difficulty, string> = { 1: "קל", 2: "בינוני", 3: "קשה" };

export const dimensionNames: Record<RubricDimension, string> = {
  accuracy: "דיוק",
  understanding: "הבנה",
  terminology: "מונחים",
  completeness: "שלמות",
  application: "יישום",
  relevance: "רלוונטיות",
  knowledge: "ידע",
};

export function roundTitle(mode: PracticeMode, focus: PracticeFocus) {
  if (focus === "mistakes") return "תיקון טעויות";
  if (focus === "weak") return "חיזוק נושאים חלשים";
  return findPracticeMode(mode)!.title;
}
