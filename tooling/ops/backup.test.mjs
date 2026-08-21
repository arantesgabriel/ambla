import assert from "node:assert/strict";
import test from "node:test";

import {
  BACKUP_INTEGRITY_TABLES,
  decryptDump,
  encryptDump,
  parseEncryptionKey,
  planEncryptedDump,
  refuseEmbeddedSecrets,
  restorePlan,
  rotateArtifacts,
} from "./backup.mjs";

const KEY = parseEncryptionKey("ab".repeat(32));

test("portable dump is encrypted with an operator-supplied key and never embeds secrets", () => {
  const plain = Buffer.from("FAKE_DUMP postgresql://ambla:not-a-real-secret@localhost/ambla");
  const artifact = encryptDump(plain, KEY);
  assert.equal(artifact.equals(plain), false);
  assert.equal(artifact.includes(Buffer.from("not-a-real-secret")), false);
  assert.deepEqual(decryptDump(artifact, KEY), plain);
  assert.equal(refuseEmbeddedSecrets("postgresql://ambla:ambla@localhost/ambla"), false);
  assert.equal(refuseEmbeddedSecrets("process.env.DATABASE_URL"), true);
});

test("dump plan writes a dated portable artifact without a fabricated destination", () => {
  const plan = planEncryptedDump({
    backupDir: "/operator/authorized/backups",
    createdAt: new Date("2026-08-21T15:04:05.000Z"),
  });
  assert.equal(plan.artifactName, "ambla-20260821T150405Z.dump.enc");
  assert.equal(plan.metadataName, "ambla-20260821T150405Z.meta.json");
  assert.equal(plan.backupDir, "/operator/authorized/backups");
  assert.equal(BACKUP_INTEGRITY_TABLES.includes("trips"), true);
});

test("restore plan requires a sibling recovery database before cutover", () => {
  assert.throws(
    () =>
      restorePlan({
        sourceUrl: "postgresql://ambla@localhost/ambla",
        targetUrl: "postgresql://ambla@localhost/ambla",
      }),
    /sibling/i,
  );
  const plan = restorePlan({
    sourceUrl: "postgresql://ambla@localhost/ambla",
    targetUrl: "postgresql://ambla@localhost/ambla_recovery",
  });
  assert.equal(plan.targetDatabase, "ambla_recovery");
  assert.equal(plan.cutover, false);
});

test("retention rotation keeps daily 14, weekly 8, and monthly 6 slots", () => {
  const now = new Date("2026-08-21T12:00:00.000Z");
  const kept = rotateArtifacts(
    [
      { createdAt: new Date("2026-08-21T00:00:00.000Z"), id: "today" },
      { createdAt: new Date("2026-06-01T00:00:00.000Z"), id: "june" },
      { createdAt: new Date("2024-01-01T00:00:00.000Z"), id: "ancient" },
    ],
    now,
  );
  assert.deepEqual([...kept].sort(), ["june", "today"]);
});
