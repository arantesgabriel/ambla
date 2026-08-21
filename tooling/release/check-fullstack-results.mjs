import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const REQUIRED_FULLSTACK_JOURNEYS = [
  "create-account",
  "structure-itinerary",
  "collaborate",
  "plan-places-map",
  "review-revise",
  "ideas-inbox-overview",
  "active-today",
  "road-journey",
];

function collectSpecs(suites, collected = []) {
  for (const suite of suites ?? []) {
    collected.push(...(suite.specs ?? []));
    collectSpecs(suite.suites, collected);
  }
  return collected;
}

export function evaluateFullStackReport(report) {
  const specs = collectSpecs(report.suites);
  const passed = new Set(
    specs
      .filter((spec) =>
        spec.tests?.some((entry) => entry.results?.some((result) => result.status === "passed")),
      )
      .map((spec) => String(spec.title).split(":")[0]),
  );
  return {
    passed: [...passed],
    problems: REQUIRED_FULLSTACK_JOURNEYS.filter((journey) => !passed.has(journey)).map(
      (journey) => `Full-stack journey did not pass: ${journey}.`,
    ),
  };
}

export async function readFullStackReport(
  reportPath = path.join(root, "apps/web/test-results/fullstack-results.json"),
) {
  const report = JSON.parse(await readFile(reportPath, "utf8"));
  return evaluateFullStackReport(report);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  try {
    const result = await readFullStackReport();
    if (result.problems.length > 0) {
      console.error(result.problems.join("\n"));
      process.exitCode = 1;
    }
  } catch {
    console.error("Executed full-stack result artifact is missing or invalid.");
    process.exitCode = 1;
  }
}
