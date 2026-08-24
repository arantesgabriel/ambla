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

    const loaded = await import("./next.config.js");
    expect(loaded.default).toEqual(
      expect.objectContaining({
        poweredByHeader: false,
      }),
    );
    const headers = loaded.default.headers;
    expect(headers).toEqual(expect.any(Function));
    await expect(headers?.()).resolves.toEqual([
      expect.objectContaining({
        headers: expect.arrayContaining([
          expect.objectContaining({ key: "Content-Security-Policy" }),
          expect.objectContaining({ key: "Strict-Transport-Security" }),
          expect.objectContaining({ key: "Permissions-Policy" }),
        ]),
      }),
    ]);
  });

  it("allows browser connections to the configured API origin", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://127.0.0.1:3101/v1");

    const loaded = await import("./next.config.js");
    const definitions = await loaded.default.headers?.();
    const policy = definitions?.[0]?.headers.find(
      (header) => header.key === "Content-Security-Policy",
    )?.value;

    expect(policy).toContain("connect-src 'self' http://127.0.0.1:3101 https:");
  });
});
