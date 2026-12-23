import "server-only";

import { requireSession } from "@/lib/auth/session";
import { unwrap } from "@/lib/supabase/result";
import type { Flashcard, PracticeItem, PracticeMode } from "@/types/domain";

import type { PracticeService } from "../contracts";

const ROUND = 10;
const MIXED = { "multiple-choice": 3, open: 1, flashcard: 2 };

type Session = Awaited<ReturnType<typeof requireSession>>;

function shuffle<T>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

async function loadQuestions({ supabase }: Session, type: "multiple-choice" | "open") {
  const rows = await supabase
    .from("practice_questions")
    .select("id, topic, prompt, options, correct_index, explanation, criteria, model_answer")
    .eq("question_type", type)
    .eq("is_published", true)
    .then(unwrap);
  // The table's constraint guarantees the columns that belong to each type.
  return rows.map((row): PracticeItem =>
    type === "open"
      ? {
          type,
          id: row.id,
          topic: row.topic,
          prompt: row.prompt,
          criteria: row.criteria!,
          modelAnswer: row.model_answer!,
        }
      : {
          type,
          id: row.id,
          topic: row.topic,
          prompt: row.prompt,
          options: row.options!,
          correctIndex: row.correct_index!,
          explanation: row.explanation!,
        },
  );
}

async function loadFlashcards({ supabase }: Session) {
  const rows = await supabase
    .from("flashcards")
    .select("id, topic, front, back")
    .eq("is_published", true)
    .then(unwrap);
  return rows.map((row): Flashcard => ({
    type: "flashcard",
    id: row.id,
    topic: row.topic,
    term: row.front,
    definition: row.back,
  }));
}

async function getItems(mode: PracticeMode): Promise<PracticeItem[]> {
  const session = await requireSession();
  if (mode === "flashcards") return shuffle(await loadFlashcards(session)).slice(0, ROUND);
  if (mode !== "mixed") return shuffle(await loadQuestions(session, mode)).slice(0, ROUND);
  const [closed, open, cards] = await Promise.all([
    loadQuestions(session, "multiple-choice"),
    loadQuestions(session, "open"),
    loadFlashcards(session),
  ]);
  return shuffle([
    ...shuffle(closed).slice(0, MIXED["multiple-choice"]),
    ...shuffle(open).slice(0, MIXED.open),
    ...shuffle(cards).slice(0, MIXED.flashcard),
  ]);
}

export const practiceService: PracticeService = {
  getItems,
  async countItems() {
    const { supabase } = await requireSession();
    const countQuestions = async (type: string) => {
      const { count, error } = await supabase
        .from("practice_questions")
        .select("id", { count: "exact", head: true })
        .eq("question_type", type)
        .eq("is_published", true);
      if (error) throw new Error(`Counting questions failed: ${error.message}`);
      return count ?? 0;
    };
    const countFlashcards = async () => {
      const { count, error } = await supabase
        .from("flashcards")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true);
      if (error) throw new Error(`Counting flashcards failed: ${error.message}`);
      return count ?? 0;
    };
    const [closed, open, cards] = await Promise.all([
      countQuestions("multiple-choice"),
      countQuestions("open"),
      countFlashcards(),
    ]);
    return {
      "multiple-choice": Math.min(closed, ROUND),
      open: Math.min(open, ROUND),
      flashcards: Math.min(cards, ROUND),
      mixed:
        Math.min(closed, MIXED["multiple-choice"]) +
        Math.min(open, MIXED.open) +
        Math.min(cards, MIXED.flashcard),
    };
  },
};
