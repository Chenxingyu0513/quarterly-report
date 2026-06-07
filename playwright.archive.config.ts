import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "public-archive.spec.ts",
  timeout: 30000,
  expect: { timeout: 10000 },
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run archive:build && node scripts/serve-public-archive.mjs",
    port: 4173,
    reuseExistingServer: false,
    timeout: 60000,
  },
});
