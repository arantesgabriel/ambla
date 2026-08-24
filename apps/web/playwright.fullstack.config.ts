import { defineConfig, devices } from "@playwright/test";

const databaseUrl =
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  "postgresql://ambla:ambla-local-only@127.0.0.1:5432/ambla";
const apiPort = process.env.AMBLA_FULLSTACK_API_PORT ?? "3101";
const webPort = process.env.AMBLA_FULLSTACK_WEB_PORT ?? "3100";
const apiUrl = `http://127.0.0.1:${apiPort}`;
const webUrl = `http://127.0.0.1:${webPort}`;

export default defineConfig({
  expect: { timeout: 10_000 },
  fullyParallel: false,
  outputDir: "test-results/fullstack-artifacts",
  reporter: [["line"], ["json", { outputFile: "test-results/fullstack-results.json" }]],
  testDir: "./e2e-fullstack",
  timeout: 45_000,
  use: { baseURL: webUrl, trace: "retain-on-failure" },
  webServer: [
    {
      command:
        "pnpm --filter @ambla/api exec node --env-file-if-exists=../../.env --import tsx src/server.ts",
      env: {
        ...process.env,
        AMBLA_DEPLOYMENT_ENVIRONMENT: "test",
        API_PUBLIC_URL: apiUrl,
        AUTH_SECRET: "closed-alpha-fullstack-auth-secret-32-chars",
        CORS_ORIGINS: webUrl,
        DATABASE_URL: databaseUrl,
        NODE_ENV: "test",
        PORT: apiPort,
        WEB_APP_URL: webUrl,
      },
      reuseExistingServer: false,
      timeout: 120_000,
      url: `${apiUrl}/health/ready`,
    },
    {
      command: `pnpm --filter @ambla/web dev --hostname 127.0.0.1 --port ${webPort}`,
      env: { ...process.env, NEXT_PUBLIC_API_URL: apiUrl },
      reuseExistingServer: false,
      timeout: 120_000,
      url: webUrl,
    },
  ],
  workers: 1,
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
