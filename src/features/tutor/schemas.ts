import { z } from "zod";

export const MAX_MESSAGE_LENGTH = 4000;
export const MAX_TITLE_LENGTH = 80;

export const askTutorSchema = z
  .object({
    /** Null starts a new conversation. */
    conversationId: z.uuid().nullable(),
    message: z.string().trim().max(MAX_MESSAGE_LENGTH, "ההודעה ארוכה מדי.").default(""),
    action: z.enum(["simpler", "example", "rephrase", "exam", "quiz", "compare"]).optional(),
    /** Answers the last saved message, which got no answer, instead of adding a new one. */
    retry: z.boolean().default(false),
  })
  .refine((input) => input.retry || input.action || input.message.length > 0, {
    message: "צריך לכתוב הודעה.",
  })
  .refine((input) => !input.retry || input.conversationId, { message: "השיחה לא נמצאה." });
export type AskTutorInput = z.input<typeof askTutorSchema>;

export const renameSchema = z.object({
  title: z.string().trim().min(1, "צריך לכתוב שם לשיחה.").max(MAX_TITLE_LENGTH, "השם ארוך מדי."),
});
