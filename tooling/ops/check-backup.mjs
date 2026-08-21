import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { refuseEmbeddedSecrets } from "./backup.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const REQUIRED_RUNBOOK_SNIPPETS = [
  "RPO ≤ 15 min",
  "RTO ≤ 4 h",
  "Railway volume backups",
  "Railway PITR",
  "encrypted portable pg_dump",
  "sibling",
  "daily 14",
  "weekly 8",
  "monthly 6",
  "quarterly",
  "Destructive-migration",
  "AMBLA_BACKUP_DIR",
  "AMBLA_BACKUP_ENCRYPTION_KEY",
  "not verified until restore",
  "HUMAN CHECKPOINT",
];

export async function assertBackupDefinitions() {
  const problems = [];
  const runbook = await readFile(path.join(root, "docs/ops/Backup_Restore.md"), "utf8");
  const script = await readFile(path.join(root, "tooling/ops/backup.mjs"), "utf8");
  const exampleEnv = await readFile(path.join(root, ".env.example"), "utf8");
  const schedule = await readFile(path.join(root, ".github/workflows/backup.yml"), "utf8");

  for (const snippet of REQUIRED_RUNBOOK_SNIPPETS) {
    if (!runbook.includes(snippet)) {
      problems.push(`Runbook must include “${snippet}”.`);
    }
  }
  if (!refuseEmbeddedSecrets(script)) {
    problems.push("Backup scripts must not embed database passwords.");
  }
  if (
    !/^AMBLA_BACKUP_ENCRYPTION_KEY=$/m.test(exampleEnv) ||
    !/^AMBLA_BACKUP_DIR=$/m.test(exampleEnv)
  ) {
    problems.push(".env.example must declare empty backup key and directory placeholders.");
  }
  if (!/^RECOVERY_DATABASE_URL=$/m.test(exampleEnv)) {
    problems.push(".env.example must declare an empty sibling recovery URL placeholder.");
  }
  if (
    !/^AMBLA_BACKUP_UPLOAD_URL=$/m.test(exampleEnv) ||
    !/^AMBLA_BACKUP_UPLOAD_TOKEN=$/m.test(exampleEnv)
  ) {
    problems.push(".env.example must declare the external backup destination placeholders.");
  }
  if (!schedule.includes("schedule:") || !schedule.includes("dump-upload")) {
    problems.push("Encrypted portable backup must have an executable daily schedule.");
  }
  if (!script.includes("uploadEncryptedDump") || !script.includes('method: "PUT"')) {
    problems.push("Encrypted portable backup must upload outside the application platform.");
  }
  if (!script.includes("pg_dump") || !script.includes("aes-256-gcm")) {
    problems.push("Backup automation must encrypt a portable pg_dump.");
  }
  if (!runbook.includes("production-ready") && !runbook.includes("not production ready")) {
    problems.push("Runbook must state that an unevidenced drill is not production ready.");
  }

  const externalRestoreDrillCompleted = /HUMAN CHECKPOINT[\s\S]*\[[ xX]\].*restore drill/i.test(
    runbook,
  )
    ? /\[[xX]\].*restore drill/i.test(runbook)
    : false;

  return {
    problems,
    readiness: {
      externalRestoreDrillCompleted,
      productionDurabilityReady: false,
      scriptsRefuseEmbeddedSecrets: refuseEmbeddedSecrets(script),
    },
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const { problems } = await assertBackupDefinitions();
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  }
}
