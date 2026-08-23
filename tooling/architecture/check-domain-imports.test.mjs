import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import test from "node:test";

const toolingDirectory = path.dirname(fileURLToPath(import.meta.url));
const checkerPath = path.join(toolingDirectory, "check-domain-imports.mjs");

function runChecker(targetDirectory) {
  return spawnSync(process.execPath, [checkerPath, targetDirectory], {
    cwd: path.resolve(toolingDirectory, "../.."),
    encoding: "utf8",
  });
}

test("the Domain boundary accepts the framework-independent package", () => {
  const result = runChecker("packages/domain");

  assert.equal(result.status, 0, result.stderr);
});

test("the Domain boundary rejects a forbidden framework import", () => {
  const result = runChecker("tooling/architecture/fixtures/forbidden-domain");

  assert.equal(result.status, 1);
  assert.match(result.stderr, /@ambla\/database/);
  assert.match(result.stderr, /fastify/);
  assert.match(result.stderr, /Forbidden Domain import/);
});

test("the Domain boundary rejects a relative import that escapes the package", () => {
  const result = runChecker("tooling/architecture/fixtures/forbidden-domain-relative");

  assert.equal(result.status, 1);
  assert.match(result.stderr, /\.\.\/\.\.\/\.\.\/\.\.\/packages\/database/);
  assert.match(result.stderr, /Forbidden Domain import/);
});

test("the Application boundary rejects infrastructure and integration imports", () => {
  const result = runChecker("tooling/architecture/fixtures/forbidden-application");

  assert.equal(result.status, 1);
  assert.match(result.stderr, /@ambla\/integrations/);
});

test("the Application package depends only on Domain and its own modules", () => {
  const result = runChecker("packages/application");

  assert.equal(result.status, 0, result.stderr);
});
