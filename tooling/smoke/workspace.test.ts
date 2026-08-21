import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

const workspaceRoot = path.resolve(import.meta.dirname, "../..");

async function readJson(relativePath: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(path.join(workspaceRoot, relativePath), "utf8")) as Record<
    string,
    unknown
  >;
}

describe("reproducible workspace contract", () => {
  it("pins Node 24 and pnpm and exposes every PR correctness command", async () => {
    const rootPackage = await readJson("package.json");
    const scripts = rootPackage.scripts as Record<string, string>;
    const engines = rootPackage.engines as Record<string, string>;

    expect(rootPackage.packageManager).toBe("pnpm@11.19.0");
    expect(engines.node).toBe(">=24 <25");
    expect(scripts).toEqual(
      expect.objectContaining({
        build: expect.any(String),
        "check:architecture": expect.any(String),
        "check:bundles": expect.any(String),
        "check:backup": expect.any(String),
        "check:closed-alpha": expect.any(String),
        "check:deploy": expect.any(String),
        lint: expect.any(String),
        "scan:dependencies": expect.any(String),
        "scan:secrets": expect.any(String),
        test: expect.any(String),
        "test:integration": expect.any(String),
        typecheck: expect.any(String),
      }),
    );
    expect(scripts.typecheck).toContain("tsconfig.tests.json");
  });

  it.each(["web", "api", "worker"])("provides a buildable %s app", async (app) => {
    const appPackage = await readJson(`apps/${app}/package.json`);
    const scripts = appPackage.scripts as Record<string, string>;

    expect(scripts.build).toEqual(expect.any(String));
    expect(scripts.start).toEqual(expect.any(String));
  });

  it.each([
    "application",
    "config",
    "contracts",
    "database",
    "domain",
    "integrations",
    "test-support",
    "ui",
  ])("provides the %s module boundary", async (packageName) => {
    const workspacePackage = await readJson(`packages/${packageName}/package.json`);

    expect(workspacePackage.name).toBe(`@ambla/${packageName}`);
    expect(workspacePackage.private).toBe(true);
  });
});
