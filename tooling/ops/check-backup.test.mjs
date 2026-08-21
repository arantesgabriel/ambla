import assert from "node:assert/strict";
import test from "node:test";

import { assertBackupDefinitions } from "./check-backup.mjs";

test("backup definitions document RPO/RTO, sibling restore, retention, and a pending external drill", async () => {
  const { problems, readiness } = await assertBackupDefinitions();
  assert.deepEqual(problems, []);
  assert.equal(readiness.scriptsRefuseEmbeddedSecrets, true);
  assert.equal(readiness.externalRestoreDrillCompleted, false);
  assert.equal(readiness.productionDurabilityReady, false);
});
