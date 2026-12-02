import { defineConfig, devices } from "@playwright/test";

const MOCK_PORT = 54321;
const APP_PORT = 3100;

/**
 * End-to-end tests run the production build against e2e/mock-server.mjs, which stands
 * in for Supabase Auth and the BLECA API, so no real services or secrets are needed.
 */
export default defineConfig({
  testDir: "e2e",
  workers: 1, // tests share one mock dataset, reset before each test
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${APP_PORT}`, trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /(learner|a11y)\.spec\.ts/ },
  ],
  webServer: [
    { command: "node e2e/mock-server.mjs", port: MOCK_PORT, reuseExistingServer: !process.env.CI },
    {
      command: `npm run build && npm run start -- -p ${APP_PORT}`,
      port: APP_PORT,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${MOCK_PORT}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
        NEXT_PUBLIC_API_URL: `http://localhost:${MOCK_PORT}`,
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
