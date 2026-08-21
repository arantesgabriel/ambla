import assert from "node:assert/strict";
import test from "node:test";

import {
  REQUIRED_FULLSTACK_JOURNEYS,
  evaluateFullStackReport,
} from "./check-fullstack-results.mjs";

test("requires executed passing evidence for every release journey", () => {
  const report = {
    suites: REQUIRED_FULLSTACK_JOURNEYS.slice(0, 7).map((title) => ({
      specs: [{ tests: [{ results: [{ status: "passed" }] }], title: `${title}: seam` }],
    })),
  };
  assert.deepEqual(evaluateFullStackReport(report).problems, [
    "Full-stack journey did not pass: road-journey.",
  ]);
});
