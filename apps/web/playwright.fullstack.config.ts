import { defineConfig, devices } from "@playwright/test";

const databaseUrl =
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgresql://ambla:ambla-local@127.0.0.1:5432/ambla_fullstack_test";

export default defineConfig({
  expect: { timeout: 10_000 },
  fullyParallel: false,
  outputDir: "test-results/fullstack-artifacts",
  reporter: [["line"], ["json", { outputFile: "test-results/fullstack-results.json" }]],
  testDir: "./e2e-fullstack",
  timeout: 45_000,
  use: { baseURL: "http://127.0.0.1:3000", trace: "retain-on-failure" },
  webServer: [
    {
      command: "pnpm --filter @ambla/api dev",
      env: {
        ...process.env,
        API_PUBLIC_URL: "http://127.0.0.1:3001",
        AUTH_SECRET: "closed-alpha-fullstack-auth-secret-32-chars",
        CORS_ORIGINS: "http://127.0.0.1:3000",
        DATABASE_URL: databaseUrl,
        NODE_ENV: "test",
        PORT: "3001",
        WEB_APP_URL: "http://127.0.0.1:3000",
      },
      reuseExistingServer: false,
      timeout: 120_000,
      url: "http://127.0.0.1:3001/health/ready",
    },
    {
      command: "pnpm --filter @ambla/web dev --hostname 127.0.0.1",
      env: { ...process.env, NEXT_PUBLIC_API_URL: "http://127.0.0.1:3001" },
      reuseExistingServer: false,
      timeout: 120_000,
      url: "http://127.0.0.1:3000",
    },
  ],
  workers: 1,
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
