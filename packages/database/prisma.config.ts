import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { defineConfig } from "prisma/config";

import { requireDatabaseUrl } from "./src/prisma-environment.js";

const rootEnvironmentFile = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(rootEnvironmentFile)) {
  process.loadEnvFile(rootEnvironmentFile);
}

export default defineConfig({
  datasource: {
    url: requireDatabaseUrl(process.env),
  },
  migrations: {
    path: process.env.AMBLA_MIGRATIONS_PATH ?? "prisma/migrations",
  },
  schema: "prisma/schema.prisma",
});
