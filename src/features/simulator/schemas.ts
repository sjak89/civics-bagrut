import { z } from "zod";

/** Exams a student may create in one day. Each one takes several requests to the free AI. */
export const MAX_EXAMS_PER_DAY = 5;
export const MAX_ANSWER_LENGTH = 8000;

export const examSettingsSchema = z.object({
  /** full: the structure of questionnaire 34281. short: three parts in about an hour. */
  format: z.enum(["full", "short"]),
  /** open: only written answers, as in the real exam. mixed: some multiple-choice questions. */
  style: z.enum(["open", "mixed"]),
  difficulty: z.enum(["easy", "medium", "hard", "varied"]),
  /** Empty for the whole curriculum. */
  chapterIds: z.array(z.string().min(1).max(80)).max(40),
  /** extended: a quarter more time. */
  timing: z.enum(["standard", "extended", "none"]),
});
export type ExamSettings = z.infer<typeof examSettingsSchema>;

export const savedAnswerSchema = z.object({
  questionId: z.uuid(),
  text: z.string().max(MAX_ANSWER_LENGTH, "התשובה ארוכה מדי."),
  selected: z.number().int().min(0).max(5).nullable(),
  flagged: z.boolean(),
});
export type SavedAnswer = z.infer<typeof savedAnswerSchema>;
