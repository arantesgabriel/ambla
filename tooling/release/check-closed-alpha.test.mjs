import assert from "node:assert/strict";
import test from "node:test";

import { assertClosedAlphaAudit } from "./check-closed-alpha.mjs";

test("Closed Alpha audit maps eight seams, evals, and pending human checkpoints without calling production ready", async () => {
  const { problems, readiness } = await assertClosedAlphaAudit();
  assert.deepEqual(problems, []);
  assert.equal(readiness.eightSeamsPresent, true);
  assert.equal(readiness.evalSuitePresent, true);
  assert.equal(readiness.blockingP1, false);
  assert.equal(readiness.implementationComplete, true);
  assert.equal(readiness.externalProvisioningComplete, false);
  assert.equal(readiness.productionReady, false);
  assert.equal(readiness.restoreDrillCompleted, false);
  assert.equal(readiness.deviceDogfoodCompleted, false);
});
