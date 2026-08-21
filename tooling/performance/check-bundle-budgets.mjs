#!/usr/bin/env node
import { existsSync } from "node:fs";
import path from "node:path";

import { evaluateBundleBudgets } from "./bundle-budgets.mjs";

const buildDirectory = path.resolve(process.argv[2] ?? "apps/web/.next");
const sharedManifestPath = path.join(buildDirectory, "build-manifest.json");

if (!existsSync(sharedManifestPath)) {
  console.error(
    `Bundle budget check needs a Next.js build at ${sharedManifestPath}. Run pnpm build first.`,
  );
  process.exit(1);
}

const findings = evaluateBundleBudgets(buildDirectory);
if (findings.length > 0) {
  console.error(findings.join("\n"));
  process.exit(1);
}

console.log("Bundle budgets passed.");
