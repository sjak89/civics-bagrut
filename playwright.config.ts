import { defineConfig } from "@playwright/test";

const port = 3100;
/** The same app, set up for a Supabase project that cannot send emails. */
const noEmailPort = 3101;

const server = (port: number, env: Record<string, string> = {}) => ({
  command: `npx next start -p ${port}`,
  port,
  reuseExistingServer: true,
  env: { SITE_URL: `http://localhost:${port}`, EMAILS_ENABLED: "true", ...env },
});

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "line",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "he-IL",
    timezoneId: "Asia/Jerusalem",
    // Set when the machine already has a Chromium that Playwright did not install.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: "setup", testMatch: "auth.setup.ts" },
    {
      name: "layout",
      testMatch: "routes.spec.ts",
      dependencies: ["setup"],
      use: { storageState: "e2e/.auth/student.json" },
    },
    { name: "features", testMatch: /(auth|flows|privacy|study-days)\.spec\.ts/ },
    {
      name: "no-email",
      testMatch: "no-email.spec.ts",
      use: { baseURL: `http://localhost:${noEmailPort}` },
    },
  ],
  webServer: [server(port), server(noEmailPort, { EMAILS_ENABLED: "false" })],
});
