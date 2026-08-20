import { afterEach, describe, expect, it, vi } from "vitest";

describe("Next startup configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("fails startup with an actionable error when NEXT_PUBLIC_API_URL is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");

    await expect(import("./next.config.js")).rejects.toMatchObject({
      message: expect.stringContaining("NEXT_PUBLIC_API_URL"),
      variables: ["NEXT_PUBLIC_API_URL"],
    });
  });

  it("fails startup when NEXT_PUBLIC_API_URL is not a valid URL", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "ambla-api");

    await expect(import("./next.config.js")).rejects.toMatchObject({
      message: expect.stringContaining("Check .env.example"),
      variables: ["NEXT_PUBLIC_API_URL"],
    });
  });

  it("allows startup with canonical web configuration", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3001");

    await expect(import("./next.config.js")).resolves.toHaveProperty("default");
  });
});
