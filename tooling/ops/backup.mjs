import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAGIC = Buffer.from("AMBLA1");
const DESTRUCTIVE_SQL =
  /\b(DROP\s+(TABLE|COLUMN|DATABASE|INDEX|SCHEMA)|ALTER\s+TABLE\b[^;]*\bDROP\b|TRUNCATE\b)/i;

export const BACKUP_INTEGRITY_TABLES = [
  "users",
  "guest_identities",
  "trip_participants",
  "trips",
  "change_records",
  "bookings",
  "ambla_proposals",
  "ambla_jobs",
  "route_plans",
  "route_stops",
  "trip_share_links",
  "guest_sessions",
  "auth_users",
  "auth_sessions",
];

export const BACKUP_RETENTION = {
  dailyDays: 14,
  weeklyWeeks: 8,
  monthlyMonths: 6,
};

export function parseEncryptionKey(hex) {
  if (typeof hex !== "string" || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("AMBLA_BACKUP_ENCRYPTION_KEY must be 32 bytes encoded as 64 hex characters.");
  }
  return Buffer.from(hex, "hex");
}

export function refuseEmbeddedSecrets(source) {
  return !/postgresql:\/\/[^\s'"]+:[^\s'"]+@/i.test(source);
}

export function encryptDump(plaintext, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), ciphertext]);
}

export function decryptDump(artifact, key) {
  if (artifact.subarray(0, MAGIC.length).equals(MAGIC) === false) {
    throw new Error("Backup artifact is not an AMBLA encrypted dump.");
  }
  const iv = artifact.subarray(MAGIC.length, MAGIC.length + 12);
  const tag = artifact.subarray(MAGIC.length + 12, MAGIC.length + 28);
  const ciphertext = artifact.subarray(MAGIC.length + 28);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function planEncryptedDump(input) {
  if (!input.backupDir) {
    throw new Error(
      "AMBLA_BACKUP_DIR must be an operator-authorized path; no default destination exists.",
    );
  }
  const stamp = input.createdAt
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
  return {
    artifactName: `ambla-${stamp}.dump.enc`,
    backupDir: input.backupDir,
    metadataName: `ambla-${stamp}.meta.json`,
  };
}

export function databaseNameFromUrl(url) {
  const parsed = new URL(url);
  return decodeURIComponent(parsed.pathname.replace(/^\//, "").split("/")[0] ?? "");
}

export function restorePlan(input) {
  const sourceDatabase = databaseNameFromUrl(input.sourceUrl);
  const targetDatabase = databaseNameFromUrl(input.targetUrl);
  if (sourceDatabase === targetDatabase) {
    throw new Error("Restore must target a sibling/recovery database, never the only source.");
  }
  if (!/(recovery|restore|sibling)/i.test(targetDatabase)) {
    throw new Error("Restore target database name must identify a sibling/recovery database.");
  }
  return {
    cutover: false,
    sourceDatabase,
    targetDatabase,
  };
}

function isoWeekKey(date) {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function rotateArtifacts(artifacts, now) {
  const keep = new Set();
  const dailyCutoff = new Date(now.getTime() - BACKUP_RETENTION.dailyDays * 86_400_000);
  const weeklyCutoff = new Date(now.getTime() - BACKUP_RETENTION.weeklyWeeks * 7 * 86_400_000);
  const monthlyCutoff = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - BACKUP_RETENTION.monthlyMonths,
      now.getUTCDate(),
    ),
  );
  const newestByWeek = new Map();
  const newestByMonth = new Map();

  for (const artifact of artifacts) {
    if (artifact.createdAt >= dailyCutoff) {
      keep.add(artifact.id);
    }
    if (artifact.createdAt >= weeklyCutoff) {
      const week = isoWeekKey(artifact.createdAt);
      const current = newestByWeek.get(week);
      if (!current || artifact.createdAt > current.createdAt) {
        newestByWeek.set(week, artifact);
      }
    }
    if (artifact.createdAt >= monthlyCutoff) {
      const month = `${artifact.createdAt.getUTCFullYear()}-${String(artifact.createdAt.getUTCMonth() + 1).padStart(2, "0")}`;
      const current = newestByMonth.get(month);
      if (!current || artifact.createdAt > current.createdAt) {
        newestByMonth.set(month, artifact);
      }
    }
  }
  for (const artifact of newestByWeek.values()) {
    keep.add(artifact.id);
  }
  for (const artifact of newestByMonth.values()) {
    keep.add(artifact.id);
  }
  return keep;
}

export function assertDestructiveMigrationCheckpoint(input) {
  if (!DESTRUCTIVE_SQL.test(input.sql)) {
    return;
  }
  if (input.verifiedRestore?.restoredInto !== "sibling") {
    throw new Error(
      "Destructive migration requires a sibling-verified recovery point before deploy.",
    );
  }
}

export function integrityQuery() {
  return `
    SELECT c.relname AS table_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY 1
  `;
}

export function evaluateIntegrity(tables) {
  const present = new Set(tables);
  const missing = BACKUP_INTEGRITY_TABLES.filter((table) => !present.has(table));
  return { missing, ok: missing.length === 0 };
}

export async function runCommand(file, args, options = {}) {
  const runner = options.run ?? defaultRun;
  return runner(file, args, options);
}

function defaultRun(file, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      env: options.env ?? process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const stdout = [];
    const stderr = [];
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      const result = {
        code,
        stderr: Buffer.concat(stderr),
        stdout: Buffer.concat(stdout),
      };
      if (code === 0) {
        resolve(result);
      } else {
        reject(new Error(`${file} failed (${code}): ${result.stderr.toString("utf8")}`));
      }
    });
  });
}

export async function createEncryptedDump(input) {
  const key = parseEncryptionKey(input.encryptionKey);
  const plan = planEncryptedDump({
    backupDir: input.backupDir,
    createdAt: input.createdAt ?? new Date(),
  });
  await mkdir(plan.backupDir, { recursive: true });
  const dumped = await runCommand(
    "pg_dump",
    [`--dbname=${input.connectionUrl}`, "--format=plain", "--no-acl", "--no-owner"],
    { run: input.run },
  );
  const artifact = encryptDump(dumped.stdout, key);
  const artifactPath = path.join(plan.backupDir, plan.artifactName);
  await writeFile(artifactPath, artifact);
  await writeFile(
    path.join(plan.backupDir, plan.metadataName),
    JSON.stringify(
      {
        createdAt: (input.createdAt ?? new Date()).toISOString(),
        format: "pg_dump-plain+aes-256-gcm",
        integrityTables: BACKUP_INTEGRITY_TABLES,
        verified: false,
      },
      null,
      2,
    ),
  );
  return { ...plan, artifactPath, bytes: artifact.length };
}

export async function uploadEncryptedDump(input) {
  if (!input.uploadUrl || !input.uploadToken) {
    throw new Error("External backup upload URL and token are required.");
  }
  const fetchImpl = input.fetch ?? fetch;
  const artifactName = path.basename(input.artifactPath);
  const response = await fetchImpl(
    `${input.uploadUrl.replace(/\/$/, "")}/${encodeURIComponent(artifactName)}`,
    {
      body: await readFile(input.artifactPath),
      headers: {
        authorization: `Bearer ${input.uploadToken}`,
        "content-type": "application/octet-stream",
        "x-ambla-backup-artifact": artifactName,
      },
      method: "PUT",
    },
  );
  if (!response.ok) {
    throw new Error(`External backup upload failed (${String(response.status)}).`);
  }
  return { artifactName, destination: new URL(input.uploadUrl).origin, uploaded: true };
}

export async function restoreEncryptedDump(input) {
  const plan = restorePlan({ sourceUrl: input.sourceUrl, targetUrl: input.targetUrl });
  const key = parseEncryptionKey(input.encryptionKey);
  const plaintext = decryptDump(await readFile(input.artifactPath), key);
  const staging = await mkdtemp(path.join(os.tmpdir(), "ambla-restore-"));
  const dumpPath = path.join(staging, "ambla.dump");
  try {
    await writeFile(dumpPath, plaintext);
    await runCommand(
      "psql",
      ["--dbname=" + input.targetUrl, "-v", "ON_ERROR_STOP=1", "-f", dumpPath],
      { run: input.run },
    );
  } finally {
    await rm(staging, { force: true, recursive: true });
  }
  return { ...plan, restoreSucceeded: true };
}

export async function rotateBackupDirectory(backupDir, now = new Date()) {
  const entries = await readdir(backupDir);
  const artifacts = [];
  for (const name of entries) {
    if (!name.endsWith(".dump.enc")) {
      continue;
    }
    const filePath = path.join(backupDir, name);
    const info = await stat(filePath);
    artifacts.push({ createdAt: info.mtime, id: name, path: filePath });
  }
  const keep = rotateArtifacts(artifacts, now);
  const removed = [];
  for (const artifact of artifacts) {
    if (!keep.has(artifact.id)) {
      await rm(artifact.path);
      const meta = artifact.path.replace(/\.dump\.enc$/, ".meta.json");
      await rm(meta, { force: true });
      removed.push(artifact.id);
    }
  }
  return { kept: [...keep], removed };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const command = process.argv[2];
  if (command === "dump") {
    const report = await createEncryptedDump({
      backupDir: process.env.AMBLA_BACKUP_DIR,
      connectionUrl: process.env.DATABASE_URL,
      encryptionKey: process.env.AMBLA_BACKUP_ENCRYPTION_KEY,
    });
    console.log(JSON.stringify({ ok: true, ...report, connectionUrl: undefined }, null, 2));
  } else if (command === "dump-upload") {
    const report = await createEncryptedDump({
      backupDir: process.env.AMBLA_BACKUP_DIR,
      connectionUrl: process.env.DATABASE_URL,
      encryptionKey: process.env.AMBLA_BACKUP_ENCRYPTION_KEY,
    });
    const uploaded = await uploadEncryptedDump({
      artifactPath: report.artifactPath,
      uploadToken: process.env.AMBLA_BACKUP_UPLOAD_TOKEN,
      uploadUrl: process.env.AMBLA_BACKUP_UPLOAD_URL,
    });
    const rotation = await rotateBackupDirectory(report.backupDir);
    console.log(JSON.stringify({ ok: true, rotation, uploaded }, null, 2));
  } else if (command === "restore") {
    const report = await restoreEncryptedDump({
      artifactPath: process.argv[3],
      encryptionKey: process.env.AMBLA_BACKUP_ENCRYPTION_KEY,
      sourceUrl: process.env.DATABASE_URL,
      targetUrl: process.env.RECOVERY_DATABASE_URL,
    });
    console.log(JSON.stringify({ ok: true, ...report }, null, 2));
  } else if (command === "rotate") {
    const report = await rotateBackupDirectory(process.env.AMBLA_BACKUP_DIR);
    console.log(JSON.stringify({ ok: true, ...report }, null, 2));
  } else if (command === "checkpoint") {
    const sql = await readFile(process.argv[3], "utf8");
    assertDestructiveMigrationCheckpoint({
      sql,
      verifiedRestore: process.env.AMBLA_VERIFIED_BACKUP_ID
        ? {
            artifactId: process.env.AMBLA_VERIFIED_BACKUP_ID,
            at: new Date(),
            restoredInto: "sibling",
          }
        : null,
    });
    console.log(JSON.stringify({ ok: true, destructiveCheckpoint: "passed" }));
  } else {
    console.error(
      "Usage: node tooling/ops/backup.mjs dump|restore <artifact>|rotate|checkpoint <sql>",
    );
    process.exitCode = 1;
  }
}
