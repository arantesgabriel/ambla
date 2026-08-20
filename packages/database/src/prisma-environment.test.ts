import { describe, expect, it } from "vitest";

import { requireDatabaseUrl } from "./prisma-environment.js";

describe("Prisma environment", () => {
  it("requires DATABASE_URL without fabricating a fallback", () => {
    expect(() => requireDatabaseUrl({})).toThrow(/DATABASE_URL/);
  });

  it("rejects invalid values without echoing them", () => {
    const value = "mysql://admin:do-not-leak@example.invalid/database";

    try {
      requireDatabaseUrl({ DATABASE_URL: value });
      expect.unreachable("expected invalid database config");
    } catch (error) {
      expect(String(error)).toContain("DATABASE_URL");
      expect(String(error)).not.toContain(value);
    }
  });
});
