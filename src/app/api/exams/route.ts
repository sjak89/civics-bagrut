import { after } from "next/server";

import { examSettingsSchema, MAX_EXAMS_PER_DAY } from "@/features/simulator/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/supabase/result";
import { isAiConfigured } from "@/server/ai/client";
import { planExam } from "@/server/exams/blueprint";
import { runExamJobs } from "@/server/jobs/exam-runner";
import type { Json } from "@/lib/supabase/database.types";

export const maxDuration = 300;

/** Asks for a new exam. The questions are written in the background. */
export const POST = privateRoute(examSettingsSchema, async ({ input, supabase, userId }) => {
  if (!isAiConfigured()) {
    throw new ApiError(503, "no_ai", "יצירת בחינות עדיין לא הופעלה: חסר מפתח Gemini בשרת.");
  }
  const chapterIds = [...new Set(input.chapterIds)];
  // Read as the student, so a chapter of somebody else is unknown here.
  const [chapters, material] = await Promise.all([
    supabase
      .from("curriculum_chapters")
      .select("id, title")
      .in("id", chapterIds)
      .order("position")
      .then(unwrap),
    supabase
      .from("lesson_sources")
      .select("lesson_id, lesson:lessons!inner(chapter_id)")
      .then(unwrap),
  ]);
  if (chapters.length !== chapterIds.length) {
    throw new ApiError(400, "unknown_chapter", "אחד הנושאים לא נמצא. כדאי לרענן את העמוד.");
  }
  const hasMaterial = material.some(
    (row) => chapterIds.length === 0 || chapterIds.includes(row.lesson.chapter_id),
  );
  if (!hasMaterial) {
    throw new ApiError(409, "no_material", "אין עדיין בחומרים שלך מידע על הנושאים האלה.");
  }

  const plan = planExam(
    input,
    chapters.map((chapter) => chapter.title),
  );
  const id = unwrap(
    await createAdminClient().rpc("create_written_exam", {
      p_user_id: userId,
      p_title: plan.title,
      p_settings: { ...input, chapterIds },
      p_parts: plan.parts as unknown as Json,
      // The generated types do not say that this may be null.
      p_minutes: plan.minutes as number,
      p_draft: { slots: plan.slots } as unknown as Json,
      p_limit: MAX_EXAMS_PER_DAY,
    }),
  ) as string | null;
  if (!id) {
    throw new ApiError(
      429,
      "exam_limit",
      `אפשר ליצור עד ${MAX_EXAMS_PER_DAY} בחינות ביום, אחת בכל פעם. בחינה שכבר נכתבת מופיעה ברשימה למטה.`,
    );
  }
  after(() => runExamJobs());
  return { id };
});
