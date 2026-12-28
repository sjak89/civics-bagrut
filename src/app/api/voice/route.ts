import { voiceSchema } from "@/features/learn/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { createLiveConnection, LIVE_MODELS } from "@/server/ai/client";
import { countToday } from "@/server/daily-limit";
import { topicMaterial } from "@/server/lessons/topic";
import { requireLesson } from "@/server/lessons/student-actions";
import { lessonSubject, teacherSetup } from "@/server/voice/teacher";

/** Prepares one live connection to the teacher's voice. The browser opens it by itself. */
export const POST = privateRoute(voiceSchema, async ({ input, supabase, userId }) => {
  let subject: Parameters<typeof teacherSetup>[1] = null;
  if (input.lessonId) {
    const { title, stored } = await requireLesson(supabase, input.lessonId);
    if (!stored?.content) throw new ApiError(409, "changed", "השיעור עוד לא נכתב.");
    subject = lessonSubject(title, stored.content);
  } else if (input.topic) {
    const { text, terms } = await topicMaterial(supabase, userId, input.topic);
    subject = { title: input.topic, material: text, terms };
  }
  await countToday(createAdminClient(), userId, "voice");
  const model = LIVE_MODELS[input.attempt % LIVE_MODELS.length];
  try {
    return await createLiveConnection(teacherSetup(model, subject));
  } catch (error) {
    console.error("No teacher's voice:", error, error instanceof Error ? (error.cause ?? "") : "");
    throw new ApiError(503, "voice_off", "הקול של המורה לא זמין כרגע.");
  }
});
