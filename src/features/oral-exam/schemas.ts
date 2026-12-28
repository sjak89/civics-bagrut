import { z } from "zod";

/** What the browser may send. Shared with the routes under /api/oral-exam. */
export const turnsSchema = z
  .array(
    z.object({
      key: z.string().min(1).max(60),
      position: z.number().int().min(0).max(100),
      role: z.enum(["examiner", "student"]),
      via: z.enum(["voice", "text"]),
      text: z.string().trim().min(1).max(8000),
      atSeconds: z.number().int().min(0).max(14_400),
    }),
  )
  .max(60);

const elapsedSeconds = z.number().int().min(0).max(14_400);

export const createExamSchema = z.object({
  mode: z.enum(["short", "standard", "full"]),
  withHelp: z.boolean().default(false),
  /** The first request was not answered in time, but it may have opened the examination. */
  isRetry: z.boolean().default(false),
});
export const connectSchema = z.object({ attempt: z.number().int().min(0).max(20) });
export const saveTurnsSchema = z.object({ turns: turnsSchema });
export const noteSchema = z.object({
  step: z.number().int().min(0),
  /** The examiner's words, checked on the server: a model may send anything. */
  coverage: z.string().max(40),
  elapsedSeconds,
  turns: turnsSchema,
});
export const answerSchema = z.object({
  text: z.string().trim().min(1, "צריך לכתוב תשובה.").max(4000, "התשובה ארוכה מדי."),
  key: z.string().min(1).max(50),
  step: z.number().int().min(0),
  elapsedSeconds,
  turns: turnsSchema,
});
export const helpSchema = z.object({ step: z.number().int().min(0) });
export const finishSchema = z.object({ elapsedSeconds, turns: turnsSchema });
