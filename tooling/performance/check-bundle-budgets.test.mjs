import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import { evaluateBundleBudgets, gzipSize } from "./bundle-budgets.mjs";

const directory = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures-temp");

test("gzip measurement is smaller than a repetitive script", () => {
  const raw = Buffer.from("function hello(){return 'ambla';}\n".repeat(800));
  assert.equal(gzipSize(raw) < raw.length, true);
});

test("the public and authenticated budgets fail when a route exceeds them", () => {
  rmSync(directory, { force: true, recursive: true });
  mkdirSync(path.join(directory, "static/chunks"), { recursive: true });
  const huge = randomBytes(190 * 1024);
  writeFileSync(path.join(directory, "static/chunks/public.js"), huge);
  writeFileSync(path.join(directory, "static/chunks/auth.js"), Buffer.from("ok"));

  const findings = evaluateBundleBudgets(directory, {
    pages: {
      "/(public)/page": ["static/chunks/public.js"],
      "/trips/new/page": ["static/chunks/public.js"],
      "/trips/[tripId]/itinerary/page": ["static/chunks/auth.js"],
      "/trips/[tripId]/today/page": ["static/chunks/auth.js"],
      "/trips/[tripId]/journey/page": ["static/chunks/auth.js"],
    },
  });

  assert.equal(
    findings.some((finding) => finding.includes("/(public)/page")),
    true,
  );
  rmSync(directory, { force: true, recursive: true });
});

test("budgets pass when gzip first-load JS stays inside the directional limits", () => {
  rmSync(directory, { force: true, recursive: true });
  mkdirSync(path.join(directory, "static/chunks"), { recursive: true });
  writeFileSync(path.join(directory, "static/chunks/ok.js"), "console.log('ambla')");

  const findings = evaluateBundleBudgets(directory, {
    pages: {
      "/(public)/page": ["static/chunks/ok.js"],
      "/trips/new/page": ["static/chunks/ok.js"],
      "/trips/[tripId]/itinerary/page": ["static/chunks/ok.js"],
      "/trips/[tripId]/today/page": ["static/chunks/ok.js"],
      "/trips/[tripId]/journey/page": ["static/chunks/ok.js"],
    },
  });

  assert.deepEqual(findings, []);
  rmSync(directory, { force: true, recursive: true });
});
