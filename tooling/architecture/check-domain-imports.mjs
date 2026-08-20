#!/usr/bin/env node

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const sourceExtensions = new Set([".cjs", ".cts", ".js", ".jsx", ".mjs", ".mts", ".ts", ".tsx"]);
const ignoredDirectories = new Set(["coverage", "dist", "node_modules"]);

const forbiddenPackages = [
  /^@ambla\/(?!domain(?:\/|$))/,
  /^@fastify(?:\/|$)/,
  /^@google(?:\/|$)/,
  /^@googlemaps(?:\/|$)/,
  /^@openrouter(?:\/|$)/,
  /^@prisma(?:\/|$)/,
  /^@railway(?:\/|$)/,
  /^@sentry(?:\/|$)/,
  /^better-auth(?:\/|$)/,
  /^fastify(?:\/|$)/,
  /^googleapis(?:\/|$)/,
  /^next(?:\/|$)/,
  /^openai(?:\/|$)/,
  /^openrouter(?:\/|$)/,
  /^pg-boss(?:\/|$)/,
  /^prisma(?:\/|$)/,
  /^railway(?:\/|$)/,
];

const moduleReferencePatterns = [
  /\b(?:import|export)\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g,
  /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
];

async function collectSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) {
        files.push(...(await collectSourceFiles(entryPath)));
      }
      continue;
    }

    if (entry.isFile() && sourceExtensions.has(path.extname(entry.name))) {
      files.push(entryPath);
    }
  }

  return files;
}

function isOutsideBoundary(importerPath, moduleReference, boundaryDirectory) {
  if (!moduleReference.startsWith(".") && !path.isAbsolute(moduleReference)) {
    return false;
  }

  const resolvedReference = path.resolve(path.dirname(importerPath), moduleReference);
  const relativeReference = path.relative(boundaryDirectory, resolvedReference);

  return relativeReference === ".." || relativeReference.startsWith(`..${path.sep}`);
}

function findForbiddenImports(source, importerPath, boundaryDirectory) {
  const violations = [];

  for (const pattern of moduleReferencePatterns) {
    pattern.lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
      const packageName = match[1];
      if (
        forbiddenPackages.some((forbidden) => forbidden.test(packageName)) ||
        isOutsideBoundary(importerPath, packageName, boundaryDirectory)
      ) {
        violations.push(packageName);
      }
    }
  }

  return [...new Set(violations)];
}

async function main() {
  const targetArgument = process.argv[2] ?? "packages/domain";
  const targetDirectory = path.resolve(process.cwd(), targetArgument);

  if (!(await stat(targetDirectory).catch(() => undefined))?.isDirectory()) {
    console.error(`Domain boundary target is not a directory: ${targetArgument}`);
    process.exitCode = 2;
    return;
  }

  const violations = [];
  for (const file of await collectSourceFiles(targetDirectory)) {
    const source = await readFile(file, "utf8");
    for (const packageName of findForbiddenImports(source, file, targetDirectory)) {
      violations.push(`${path.relative(process.cwd(), file)} imports ${packageName}`);
    }
  }

  if (violations.length > 0) {
    console.error("Forbidden Domain import detected:");
    for (const violation of violations) {
      console.error(`- ${violation}`);
    }
    process.exitCode = 1;
  }
}

await main();
