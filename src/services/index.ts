import "server-only";

import type { Services } from "./contracts";
import { sampleServices } from "./sample";
import { learningService } from "./supabase/learning";
import { materialsService } from "./supabase/materials";
import { practiceService } from "./supabase/practice";
import { profileService } from "./supabase/profile";

/**
 * The single place that decides where data comes from. Whatever is still in
 * `sampleServices` has no real backend yet, and the UI says so.
 */
export const services: Services = {
  ...sampleServices,
  learning: learningService,
  materials: materialsService,
  practice: practiceService,
  profile: profileService,
};
