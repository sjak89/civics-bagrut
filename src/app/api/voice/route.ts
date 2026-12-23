import { voiceSchema } from "@/features/learn/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createLiveConnection, LIVE_MODELS } from "@/server/ai/client";
import { countToday } from "@/server/daily-limit";
import { requireLesson } from "@/server/lessons/student-actions";
import { teacherSetup } from "@/server/voice/teacher";

const CONNECTIONS_PER_DAY = 150;

/** Prepares one live connection to the teacher's voice. The browser opens it by itself. */
export const POST = privateRoute(voiceSchema, async ({ input, supabase, userId }) => {
  let lesson: Parameters<typeof teacherSetup>[1] = null;
  if (input.lessonId) {
    const { title, stored } = await requireLesson(supabase, input.lessonId);
    if (!stored?.content) throw new ApiError(409, "changed", "השיעור עוד לא נכתב.");
    lesson = { title, content: stored.content };
  }
  countToday("voice", userId, CONNECTIONS_PER_DAY);
  const model = LIVE_MODELS[input.attempt % LIVE_MODELS.length];
  try {
    return await createLiveConnection(teacherSetup(model, lesson));
  } catch (error) {
    console.error("No teacher's voice:", error, error instanceof Error ? (error.cause ?? "") : "");
    throw new ApiError(503, "voice_off", "הקול של המורה לא זמין כרגע.");
  }
});
