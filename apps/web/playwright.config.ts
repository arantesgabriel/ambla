import { defineConfig, devices } from "@playwright/test";

const webPort = Number(process.env.AMBLA_WEB_E2E_PORT ?? 3000);
const webUrl = `http://127.0.0.1:${String(webPort)}`;

export default defineConfig({
  expect: { timeout: 5_000 },
  fullyParallel: false,
  reporter: "line",
  testDir: "./e2e",
  use: {
    baseURL: webUrl,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `pnpm dev --hostname 127.0.0.1 --port ${String(webPort)}`,
    env: {
      ...process.env,
      NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001",
      NEXT_PUBLIC_PROGRESSIVE_IDENTITY: "true",
    },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    url: webUrl,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      testMatch: "critical-matrix.spec.ts",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      testMatch: "critical-matrix.spec.ts",
      use: { ...devices["Desktop Safari"] },
    },
  ],
});
