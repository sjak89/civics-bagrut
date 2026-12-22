import { z } from "zod";

export const ROUND_SIZES = [5, 10, 15, 20] as const;

export const roundSchema = z.object({
  mode: z.enum(["multiple-choice", "open", "fill-blank", "matching", "flashcards", "mixed"]),
  focus: z.enum(["all", "mistakes", "weak"]).default("all"),
  chapterId: z.string().min(1).max(80).optional(),
  lessonId: z.string().min(1).max(100).optional(),
  /** One concept, for practising a mistake that keeps coming back. */
  topic: z.string().min(1).max(200).optional(),
  /** Null: from easy to hard. */
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable(),
  count: z.int().min(1).max(20),
});
export type RoundInput = z.input<typeof roundSchema>;

export const MAX_ANSWER_LENGTH = 6_000;

const answer = z.discriminatedUnion("type", [
  z.object({ type: z.literal("multiple-choice"), selectedIndex: z.int().min(0).max(5) }),
  z.object({
    type: z.literal("open"),
    text: z.string().trim().min(1, "צריך לכתוב תשובה.").max(MAX_ANSWER_LENGTH, "התשובה ארוכה מדי."),
  }),
  z.object({
    type: z.literal("fill-blank"),
    text: z.string().trim().min(1, "צריך להשלים את החסר.").max(200, "התשובה ארוכה מדי."),
  }),
  z.object({ type: z.literal("matching"), matches: z.array(z.int().min(0).max(7)).min(3).max(8) }),
  z.object({ type: z.literal("flashcard"), rating: z.enum(["known", "almost", "unknown"]) }),
]);

export const answerSchema = z.object({ position: z.int().min(0).max(99), answer });
