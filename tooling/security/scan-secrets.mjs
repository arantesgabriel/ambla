#!/usr/bin/env node

import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const ignoredDirectories = new Set([
  ".git",
  ".next",
  ".pnpm-store",
  ".turbo",
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results",
]);
const ignoredFiles = new Set(["pnpm-lock.yaml"]);
const maximumScannedFileSize = 2 * 1024 * 1024;

const signatures = [
  { label: "AWS access key", pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { label: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { label: "GitHub token", pattern: /\bgh[pousr]_[A-Za-z0-9]{36,255}\b/g },
  { label: "OpenAI-style secret", pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  { label: "private key", pattern: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/g },
];

async function collectFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) {
      continue;
    }

    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) {
        files.push(...(await collectFiles(entryPath)));
      }
    } else if (entry.isFile() && !ignoredFiles.has(entry.name)) {
      const fileStat = await stat(entryPath);
      if (fileStat.size <= maximumScannedFileSize) {
        files.push(entryPath);
      }
    }
  }
  return files;
}

const workspaceRoot = path.resolve(process.cwd(), process.argv[2] ?? ".");
const findings = [];

for (const file of await collectFiles(workspaceRoot)) {
  const content = await readFile(file);
  if (content.includes(0)) {
    continue;
  }

  const text = content.toString("utf8");
  for (const signature of signatures) {
    signature.pattern.lastIndex = 0;
    if (signature.pattern.test(text)) {
      findings.push(`${path.relative(process.cwd(), file)}: ${signature.label}`);
    }
  }
}

if (findings.length > 0) {
  console.error("Potential committed secret detected:");
  for (const finding of findings) {
    console.error(`- ${finding}`);
  }
  process.exitCode = 1;
} else {
  console.info("Secret scan passed.");
}
