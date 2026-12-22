import "server-only";

import type { Services } from "./contracts";
import { analyticsService } from "./supabase/analytics";
import { learningService } from "./supabase/learning";
import { lessonsService } from "./supabase/lessons";
import { materialsService } from "./supabase/materials";
import { oralExamService } from "./supabase/oral-exam";
import { practiceService } from "./supabase/practice";
import { profileService } from "./supabase/profile";
import { tutorService } from "./supabase/tutor";
import { writtenExamsService } from "./supabase/written-exams";

/** The single place that decides where data comes from. */
export const services: Services = {
  analytics: analyticsService,
  learning: learningService,
  lessons: lessonsService,
  materials: materialsService,
  oralExam: oralExamService,
  practice: practiceService,
  profile: profileService,
  tutor: tutorService,
  writtenExams: writtenExamsService,
};
