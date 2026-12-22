import { Layers, ListChecks, PencilLine, Shuffle, type LucideIcon } from "lucide-react";

import type { PracticeMode } from "@/types/domain";

export interface PracticeModeInfo {
  mode: PracticeMode;
  title: string;
  description: string;
  feedback: string;
  icon: LucideIcon;
}

export const practiceModes: PracticeModeInfo[] = [
  {
    mode: "multiple-choice",
    title: "שאלות סגורות",
    description: "בוחרים תשובה אחת מתוך ארבע ומקבלים הסבר מיד.",
    feedback: "בדיקה מיידית",
    icon: ListChecks,
  },
  {
    mode: "open",
    title: "שאלות פתוחות",
    description: "כותבים תשובה מלאה ומשווים אותה לתשובה לדוגמה ולמחוון.",
    feedback: "הערכה עצמית",
    icon: PencilLine,
  },
  {
    mode: "flashcards",
    title: "כרטיסיות",
    description: "חוזרים על מושגים: קוראים את המושג, נזכרים בהגדרה והופכים.",
    feedback: "הערכה עצמית",
    icon: Layers,
  },
  {
    mode: "mixed",
    title: "תרגול מעורב",
    description: "שאלות סגורות, שאלות פתוחות וכרטיסיות בסבב אחד.",
    feedback: "משולב",
    icon: Shuffle,
  },
];

export function findPracticeMode(value: string) {
  return practiceModes.find((item) => item.mode === value) ?? null;
}
