import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export async function loadRailwayCatalog() {
  return JSON.parse(await readFile(path.join(root, "deploy/railway-services.json"), "utf8"));
}

export async function assertDeployDefinitions() {
  const catalog = await loadRailwayCatalog();
  const problems = [];
  const compose = await readFile(path.join(root, "compose.yaml"), "utf8");

  if (!compose.includes("postgres:18-alpine")) {
    problems.push("Local compose must pin PostgreSQL 18.");
  }
  if (!compose.includes("ambla-postgres:/var/lib/postgresql\n")) {
    problems.push("PostgreSQL 18 must mount its parent data directory /var/lib/postgresql.");
  }

  if (catalog.region !== "us-east4") {
    problems.push("Railway region must stay US East / Virginia (us-east4).");
  }
  if (JSON.stringify(catalog.environments) !== JSON.stringify(["local", "staging", "production"])) {
    problems.push("Only local, staging, and production environments are in V1.");
  }

  const api = catalog.services.find((service) => service.name === "api");
  const web = catalog.services.find((service) => service.name === "web");
  const worker = catalog.services.find((service) => service.name === "worker");
  if (!api?.runsMigrations || web?.runsMigrations || worker?.runsMigrations) {
    problems.push("apps/api must be the sole Prisma migrate owner.");
  }
  if (!api?.preDeployCommand?.includes("migrate")) {
    problems.push("API pre-deploy must run migrations before serving traffic.");
  }

  for (const service of catalog.services) {
    const dockerfile = await readFile(path.join(root, service.dockerfile), "utf8");
    const railway = await readFile(path.join(root, service.railwayConfig), "utf8");
    if (!dockerfile.includes("node:24")) {
      problems.push(`${service.name} Dockerfile must pin Node.js 24 LTS.`);
    }
    if (service.name === "api") {
      if (!dockerfile.includes("migrate-and-start.mjs")) {
        problems.push("API image must start through the migration-owned entrypoint.");
      }
      if (!railway.includes("preDeployCommand") || !railway.includes("/health/live")) {
        problems.push("API Railway config must declare migrate pre-deploy and live health.");
      }
    } else {
      if (/migrate/i.test(dockerfile) || /migrate/i.test(railway)) {
        problems.push(`${service.name} must not run Prisma migrations.`);
      }
    }
    if (
      service.name === "web" &&
      (!dockerfile.includes("ARG NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY") ||
        !dockerfile.includes("ARG NEXT_PUBLIC_SENTRY_DSN"))
    ) {
      problems.push("Web image must accept Maps and Sentry public build arguments.");
    }
    if (!railway.includes(`healthcheckPath = "${service.healthcheckPath}"`)) {
      problems.push(`${service.name} healthcheckPath must match the catalog.`);
    }
  }

  return { catalog, problems };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const { problems } = await assertDeployDefinitions();
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  }
}
