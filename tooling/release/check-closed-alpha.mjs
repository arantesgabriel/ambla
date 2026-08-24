import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFullStackReport } from "./check-fullstack-results.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const RELEASE_SEAMS = [
  {
    e2e: "apps/web/e2e/auth.spec.ts",
    id: "create-account",
    title: "Create and persist a private Trip",
  },
  {
    e2e: "apps/web/e2e/planning.spec.ts",
    id: "structure-itinerary",
    title: "Structure itinerary and Free Time",
  },
  {
    e2e: "apps/web/e2e/collaboration.spec.ts",
    id: "collaborate",
    title: "Collaborate with a guest",
  },
  {
    e2e: "apps/web/e2e/geography.spec.ts",
    id: "plan-places-map",
    title: "Plan with Places, Map, and Routes",
  },
  { e2e: "apps/web/e2e/ambla.spec.ts", id: "review-revise", title: "Review and revise with Ambla" },
  {
    e2e: "apps/web/e2e/planning-completion.spec.ts",
    id: "ideas-inbox-overview",
    title: "Complete planning destinations",
  },
  { e2e: "apps/web/e2e/today.spec.ts", id: "active-today", title: "Use Today on an active day" },
  { e2e: "apps/web/e2e/journey.spec.ts", id: "road-journey", title: "Operate a Road Journey" },
];

const REQUIRED_EVIDENCE_SNIPPETS = [
  "implementation complete",
  "not production ready",
  "restore drill",
  "device dogfood",
  "provider policy",
  "HUMAN CHECKPOINT",
];

async function exists(relativePath) {
  try {
    await access(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}

export async function assertClosedAlphaAudit(options = {}) {
  const problems = [];
  const evidence = await readFile(path.join(root, "docs/ops/Closed_Alpha_Evidence.md"), "utf8");
  const knownIssues = await readFile(path.join(root, "docs/ops/Known_Issues.md"), "utf8");
  const evals = await readFile(path.join(root, "packages/application/src/ambla-evals.ts"), "utf8");
  const audit = await readFile(path.join(root, "docs/qa/Closed_Alpha_Release_Audit.md"), "utf8");
  const dogfood = await readFile(path.join(root, "docs/qa/Dogfood.md"), "utf8");
  const remediation = await readFile(path.join(root, "docs/qa/Remediation_Tracker.md"), "utf8");
  const fullStack =
    options.fullStack ??
    (await readFullStackReport().catch(() => ({
      passed: [],
      problems: ["Executed full-stack result artifact is missing or invalid."],
    })));
  problems.push(...fullStack.problems);

  const openRemediationRows = remediation
    .split("\n")
    .filter((line) => /^\| [A-Z]{2}-\d{2} \|/.test(line))
    .filter((line) => /\| (?:open|in_progress|blocked) \|/.test(line));
  if (openRemediationRows.length > 0) {
    problems.push(
      `Closed Alpha has ${String(openRemediationRows.length)} open implementation remediation item(s).`,
    );
  }

  for (const snippet of REQUIRED_EVIDENCE_SNIPPETS) {
    if (!evidence.toLowerCase().includes(snippet.toLowerCase())) {
      problems.push(`Evidence index must include “${snippet}”.`);
    }
  }
  if (/production ready(?!ness)/i.test(evidence) && !/not production ready/i.test(evidence)) {
    problems.push("Evidence must not declare production ready.");
  }
  if (/\[[xX]\].*restore drill/i.test(evidence)) {
    problems.push("Restore drill must remain an unchecked human checkpoint.");
  }
  if (/\bP1\b/.test(knownIssues) && !/no P1/i.test(knownIssues)) {
    problems.push("Known issues must not list an unresolved P1.");
  }

  for (const seam of RELEASE_SEAMS) {
    if (!(await exists(seam.e2e))) {
      problems.push(`Missing E2E seam ${seam.id}: ${seam.e2e}`);
    }
    if (!evidence.includes(seam.id) && !evidence.includes(seam.e2e)) {
      problems.push(`Evidence must map seam ${seam.id}.`);
    }
  }

  const evalCount = [...evals.matchAll(/id: "[a-z0-9-]+"/g)].length;
  if (evalCount < 9) {
    problems.push("Ambla eval suite must include the nine representative fixtures.");
  }
  if (
    !(await exists("apps/web/e2e/degradation.spec.ts")) ||
    !(await exists("apps/web/e2e/privacy.spec.ts"))
  ) {
    problems.push("Negative degradation and privacy suites must exist.");
  }
  if (!(await exists("apps/web/e2e/offline.spec.ts"))) {
    problems.push("Offline read suite must exist.");
  }
  if (
    !audit.toLowerCase().includes("domain") ||
    !audit.toLowerCase().includes("architecture") ||
    !audit.toLowerCase().includes("authorization")
  ) {
    problems.push("Release audit must cover domain, architecture, and authorization.");
  }
  if (!dogfood.includes("Rome") && !dogfood.includes("dogfood")) {
    problems.push("Dogfood checklist must exist.");
  }

  return {
    problems,
    readiness: {
      blockingP1: openRemediationRows.length > 0,
      deviceDogfoodCompleted: false,
      eightSeamsPresent: fullStack.passed.length === RELEASE_SEAMS.length,
      evalSuitePresent: evalCount >= 9,
      externalProvisioningComplete: false,
      implementationComplete: problems.length === 0,
      productionReady: false,
      restoreDrillCompleted: false,
    },
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const { problems } = await assertClosedAlphaAudit();
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  }
}
