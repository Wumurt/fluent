import { defineConfig, devices } from "@playwright/test";
import { join } from "node:path";

const port = Number(process.env.MORE_FLUENT_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${port}/more-fluent/`;

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  reporter: "line",
  outputDir: join(process.env.MORE_FLUENT_TEST_ARTIFACTS ?? "test-results", "playwright"),
  use: { baseURL },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["iPhone 13"], defaultBrowserType: "webkit" } },
  ],
  webServer: {
    command: "node scripts/serve.mjs",
    url: baseURL,
    gracefulShutdown: { signal: "SIGTERM", timeout: 3000 },
  },
});
