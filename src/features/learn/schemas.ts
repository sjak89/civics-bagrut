import { z } from "zod";

/** Matches the check on the block columns in the database. */
export const blockIdSchema = z.string().regex(/^[a-z0-9-]{1,40}$/);

export const MAX_MARK_LENGTH = 1000;
export const MAX_QUESTION_LENGTH = 500;

export const newMarkSchema = z.object({
  kind: z.enum(["bookmark", "highlight"]),
  blockId: blockIdSchema,
  text: z.string().trim().min(1).max(MAX_MARK_LENGTH, "הקטע ארוך מדי לסימון."),
});

export const askSchema = z
  .object({
    blockId: blockIdSchema,
    kind: z.enum(["question", "simpler", "example"]),
    question: z.string().trim().max(MAX_QUESTION_LENGTH, "השאלה ארוכה מדי.").default(""),
    /** The words the student selected inside the paragraph. */
    quote: z.string().trim().max(MAX_MARK_LENGTH).optional(),
  })
  .refine((input) => input.kind !== "question" || input.question.length >= 2, {
    message: "צריך לכתוב שאלה.",
  });

/** `any` takes a ready film, `unseen` only one that the student did not see, `new` makes one. */
export const filmRequestSchema = z.object({
  want: z.enum(["any", "unseen", "new"]),
  /** The films that the student saw, the last one first. */
  seen: z.array(z.uuid()).max(20),
});

export const MAX_TOPIC_LENGTH = 200;
const topicSchema = z
  .string()
  .trim()
  .min(2, "צריך לכתוב נושא.")
  .max(MAX_TOPIC_LENGTH, "הנושא ארוך מדי.");
export const filmSchema = z.object({ topic: topicSchema });

/** Without a lesson and without a topic the teacher only reads aloud. */
export const voiceSchema = z.object({
  lessonId: z.string().min(1).max(100).optional(),
  topic: topicSchema.optional(),
  attempt: z.number().int().min(0).max(10),
});
