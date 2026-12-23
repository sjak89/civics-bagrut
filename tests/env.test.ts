import { afterEach, expect, test, vi } from "vitest";

import { env } from "@/lib/env";

afterEach(() => vi.unstubAllEnvs());

test("on Vercel the address of the site and the secret of the daily call are found by themselves", () => {
  for (const name of ["SITE_URL", "JOBS_SECRET", "CRON_SECRET", "VERCEL_PROJECT_PRODUCTION_URL"]) {
    vi.stubEnv(name, "");
  }
  expect(() => env.siteUrl).toThrow("SITE_URL");
  expect(env.jobsSecret).toBeNull();

  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "civics.vercel.app");
  vi.stubEnv("CRON_SECRET", "daily");
  expect(env.siteUrl).toBe("https://civics.vercel.app");
  expect(env.jobsSecret).toBe("daily");

  vi.stubEnv("SITE_URL", "https://my-site.co.il/");
  expect(env.siteUrl).toBe("https://my-site.co.il");
});
