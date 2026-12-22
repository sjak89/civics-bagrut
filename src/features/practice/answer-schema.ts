import { z } from "zod";

const answer = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("multiple-choice"),
    questionId: z.string().min(1).max(100),
    selectedIndex: z.int().min(0).max(5),
  }),
  z.object({
    type: z.literal("open"),
    questionId: z.string().min(1).max(100),
    answerText: z.string().trim().min(1).max(10_000, "התשובה ארוכה מדי."),
    metCriteria: z.array(z.int().min(0).max(11)).max(12),
  }),
  z.object({
    type: z.literal("flashcard"),
    flashcardId: z.string().min(1).max(100),
    known: z.boolean(),
  }),
]);

export const practiceAnswerSchema = z
  .object({
    sessionId: z.uuid(),
    mode: z.enum(["multiple-choice", "open", "flashcards", "mixed"]),
    totalItems: z.int().min(1).max(100),
    position: z.int().min(0),
    answer,
  })
  .refine((value) => value.position < value.totalItems);

export type PracticeAnswer = z.infer<typeof answer>;
export type PracticeAnswerRequest = z.infer<typeof practiceAnswerSchema>;
