import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testIgnore: "public-archive.spec.ts",
  timeout: 30000,
  expect: { timeout: 10000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["list"], ["json", { outputFile: "test-results/e2e-results.json" }]] : "list",

  use: {
    baseURL: process.env.CI ? (process.env.PUBLISH_BASE_URL || "http://localhost:3000") : "http://localhost:3000",
    trace: "on-first-retry",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  webServer: process.env.CI
    ? []
    : [
        {
          command: "npx next dev --port 3000",
          port: 3000,
          reuseExistingServer: !process.env.CI,
          timeout: 60000,
        },
      ],
});
