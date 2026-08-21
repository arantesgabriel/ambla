import assert from "node:assert/strict";
import test from "node:test";

import { assertClosedAlphaAudit } from "./check-closed-alpha.mjs";

test("Closed Alpha audit reports accepted implementation blockers instead of declaring completion", async () => {
  const { problems, readiness } = await assertClosedAlphaAudit();
  assert.ok(problems.some((problem) => problem.includes("implementation remediation")));
  assert.equal(readiness.eightSeamsPresent, false);
  assert.equal(readiness.evalSuitePresent, true);
  assert.equal(readiness.blockingP1, true);
  assert.equal(readiness.implementationComplete, false);
  assert.equal(readiness.externalProvisioningComplete, false);
  assert.equal(readiness.productionReady, false);
  assert.equal(readiness.restoreDrillCompleted, false);
  assert.equal(readiness.deviceDogfoodCompleted, false);
});
