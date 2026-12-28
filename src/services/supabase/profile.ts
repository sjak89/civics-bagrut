import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { routes } from "@/config/navigation";
import { requireSession } from "@/lib/auth/session";
import { keep } from "@/lib/kept";
import type { Preferences } from "@/types/domain";

import type { ProfileService } from "../contracts";

const getProfile = cache(async () => {
  "use cache: private";
  keep();
  const { supabase, userId } = await requireSession();
  const { data, error } = await supabase
    .from("users")
    .select(
      "email, profiles (display_name, exam_date, daily_goal_minutes, text_size, reduce_motion)",
    )
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`Loading the profile failed: ${error.message}`);
  // The session is still valid but the account was deleted.
  if (!data?.profiles) redirect(`${routes.login}?error=account`);
  const { profiles: row } = data;
  const preferences: Preferences = {
    displayName: row.display_name,
    examDate: row.exam_date ?? "",
    dailyGoalMinutes: row.daily_goal_minutes,
    textSize: row.text_size === "large" ? "large" : "normal",
    reduceMotion: row.reduce_motion,
  };
  return { email: data.email ?? "", preferences };
});

export const profileService: ProfileService = { getProfile };
