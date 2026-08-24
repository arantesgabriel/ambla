import assert from "node:assert/strict";
import test from "node:test";

import { assertClosedAlphaAudit } from "./check-closed-alpha.mjs";
import { REQUIRED_FULLSTACK_JOURNEYS } from "./check-fullstack-results.mjs";

test("Closed Alpha audit separates implementation completion from human release checkpoints", async () => {
  const { problems, readiness } = await assertClosedAlphaAudit({
    fullStack: { passed: REQUIRED_FULLSTACK_JOURNEYS, problems: [] },
  });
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
