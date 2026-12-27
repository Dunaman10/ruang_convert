import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:3100", locale: "id-ID", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], locale: "id-ID" } }],
  webServer: {
    command: "npm run start -- --port 3100",
    url: "http://localhost:3100/id",
    reuseExistingServer: false,
  },
});
