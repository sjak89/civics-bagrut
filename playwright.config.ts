import { defineConfig } from "@playwright/test";

const port = 3100;
const openAiPort = 3101;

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
    { name: "features", testMatch: /(auth|flows|materials|privacy|study-days)\.spec\.ts/ },
  ],
  webServer: [
    { command: `node e2e/openai-stand-in.mjs ${openAiPort}`, port: openAiPort },
    {
      command: `npx next start -p ${port}`,
      port,
      reuseExistingServer: true,
      env: {
        SITE_URL: `http://localhost:${port}`,
        JOBS_SECRET: "e2e-jobs-secret",
        // The browser tests check the app around the AI, so they never call OpenAI.
        OPENAI_API_KEY: "stand-in",
        OPENAI_BASE_URL: `http://127.0.0.1:${openAiPort}/v1`,
      },
    },
  ],
});
