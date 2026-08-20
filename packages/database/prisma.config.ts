import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { defineConfig } from "prisma/config";

const rootEnvironmentFile = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(rootEnvironmentFile)) {
  process.loadEnvFile(rootEnvironmentFile);
}

export default defineConfig({
  datasource: {
    url: process.env.DATABASE_URL ?? "postgresql://ambla:ambla@localhost:5432/ambla",
  },
  migrations: {
    path: "prisma/migrations",
  },
  schema: "prisma/schema.prisma",
});
