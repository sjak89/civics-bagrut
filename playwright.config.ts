import { defineConfig } from "@playwright/test";

const port = 3100;
/** The same app, set up for a Supabase project that cannot send emails. */
const noEmailPort = 3101;
const geminiPort = 3102;

// The browser tests check the app around the AI, so they never call Gemini.
const aiEnv = {
  JOBS_SECRET: "e2e-jobs-secret",
  GEMINI_API_KEY: "stand-in",
  GEMINI_BASE_URL: `http://127.0.0.1:${geminiPort}`,
};

const server = (port: number, env: Record<string, string> = {}) => ({
  command: `npx next start -p ${port}`,
  port,
  reuseExistingServer: true,
  env: { SITE_URL: `http://localhost:${port}`, EMAILS_ENABLED: "true", ...aiEnv, ...env },
});

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: "line",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "he-IL",
    timezoneId: "Asia/Jerusalem",
    // Requests that pass through a service worker cannot be stopped by a test. pwa.spec.ts allows it.
    serviceWorkers: "block",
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
    {
      name: "features",
      testMatch:
        /(analytics|auth|feed|flows|instant|lessons|live-lesson|materials|opening|oral-exam|practice|privacy|pwa|shared-device|simulator|starter|study-days|tutor)\.spec\.ts/,
    },
    {
      name: "no-email",
      testMatch: "no-email.spec.ts",
      use: { baseURL: `http://localhost:${noEmailPort}` },
    },
  ],
  webServer: [
    {
      command: `node e2e/gemini-stand-in.mjs ${geminiPort}`,
      port: geminiPort,
      reuseExistingServer: true,
    },
    server(port),
    server(noEmailPort, { EMAILS_ENABLED: "false" }),
  ],
});
