import { ALL } from "@/features/feed/games/bank";
import { drawingSchema, type Judgement } from "@/features/feed/games/judge";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { askAi } from "@/server/ai/client";
import { countToday } from "@/server/daily-limit";
import { judgeDrawing } from "@/server/feed/drawing";

export const maxDuration = 60;

const TIMEOUT_MS = 32_000;

/** Says how well a drawing shows an idea. The picture itself is not kept. */
export const POST = privateRoute(drawingSchema, async ({ input, userId }): Promise<Judgement> => {
  const drawing = ALL.drawings.find((item) => item.idea === input.idea);
  if (!drawing) throw new ApiError(404, "not_found", "הרעיון הזה כבר לא במשחק.");
  await countToday(
    createAdminClient(),
    userId,
    "drawings",
    "השופט החכם כבר ראה היום הרבה ציורים שלך. אפשר לבדוק לבד, ומחר הוא חוזר.",
  );
  try {
    return await judgeDrawing(drawing, input.image, askAi, AbortSignal.timeout(TIMEOUT_MS));
  } catch (error) {
    console.error("No judgement of a drawing:", error);
    throw new ApiError(503, "ai_failed", "השופט החכם עסוק כרגע. אפשר לבדוק לבד.");
  }
});
