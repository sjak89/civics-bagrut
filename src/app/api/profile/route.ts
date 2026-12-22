import { z } from "zod";

import { privateRoute } from "@/lib/api/route";

const schema = z
  .strictObject({
    displayName: z.string().trim().max(40, "השם ארוך מדי."),
    examDate: z.union([z.literal(""), z.iso.date("התאריך לא תקין.")]),
    dailyGoalMinutes: z.int().min(5).max(480),
    textSize: z.enum(["normal", "large"]),
    reduceMotion: z.boolean(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0);

export const PATCH = privateRoute(schema, async ({ input, supabase, userId }) => {
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: input.displayName,
      exam_date: input.examDate === "" ? null : input.examDate,
      daily_goal_minutes: input.dailyGoalMinutes,
      text_size: input.textSize,
      reduce_motion: input.reduceMotion,
    })
    .eq("user_id", userId)
    .select("user_id")
    .single();
  if (error) throw error;
});
