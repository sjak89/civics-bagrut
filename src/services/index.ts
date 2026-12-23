import "server-only";

import type { Services } from "./contracts";
import { sampleServices } from "./sample";
import { learningService } from "./supabase/learning";
import { lessonsService } from "./supabase/lessons";
import { materialsService } from "./supabase/materials";
import { practiceService } from "./supabase/practice";
import { profileService } from "./supabase/profile";
import { tutorService } from "./supabase/tutor";
import { writtenExamsService } from "./supabase/written-exams";

/**
 * The single place that decides where data comes from. Whatever is still in
 * `sampleServices` has no real backend yet, and the UI says so.
 */
export const services: Services = {
  ...sampleServices,
  learning: learningService,
  lessons: lessonsService,
  materials: materialsService,
  practice: practiceService,
  profile: profileService,
  tutor: tutorService,
  writtenExams: writtenExamsService,
};
