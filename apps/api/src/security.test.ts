import { describe, expect, it } from "vitest";

import {
  AUTHENTICATED_API_LIMIT,
  PUBLIC_API_LIMIT,
  createFixedWindowRateLimiter,
} from "@ambla/application";

import {
  SECURITY_HEADERS,
  cookieHasAmblaSession,
  isCsrfBlocked,
  isRateLimitExemptPath,
  requestOrigin,
} from "./security.js";

describe("HTTP security controls", () => {
  it("emits production security headers including HSTS, CSP, and Permissions-Policy", () => {
    expect(SECURITY_HEADERS["strict-transport-security"]).toContain("max-age=");
    expect(SECURITY_HEADERS["content-security-policy"]).toContain("default-src");
    expect(SECURITY_HEADERS["x-content-type-options"]).toBe("nosniff");
    expect(SECURITY_HEADERS["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(SECURITY_HEADERS["permissions-policy"]).toContain("geolocation=(self)");
    expect(SECURITY_HEADERS["permissions-policy"]).toContain("camera=()");
  });

  it("blocks cookie-authenticated unsafe requests from unlisted origins", () => {
    expect(
      isCsrfBlocked({
        allowlist: ["https://app.ambla.example"],
        cookie: "ambla.session_token=opaque",
        method: "POST",
        origin: "https://attacker.example",
      }),
    ).toBe(true);
    expect(
      isCsrfBlocked({
        allowlist: ["https://app.ambla.example"],
        cookie: "ambla.session_token=opaque",
        method: "POST",
        origin: "https://app.ambla.example",
      }),
    ).toBe(false);
    expect(
      isCsrfBlocked({
        allowlist: ["https://app.ambla.example"],
        cookie: undefined,
        method: "POST",
        origin: "https://attacker.example",
      }),
    ).toBe(false);
    expect(
      isCsrfBlocked({
        allowlist: ["https://app.ambla.example"],
        cookie: "ambla.session_token=opaque",
        method: "POST",
        origin: undefined,
      }),
    ).toBe(true);
  });

  it("reads Origin or Referer and recognizes Ambla session cookies", () => {
    expect(requestOrigin({ origin: "https://app.ambla.example" })).toBe(
      "https://app.ambla.example",
    );
    expect(requestOrigin({ referer: "https://app.ambla.example/privacy" })).toBe(
      "https://app.ambla.example",
    );
    expect(cookieHasAmblaSession("theme=dark; ambla.session_token=abc")).toBe(true);
    expect(cookieHasAmblaSession("__Secure-ambla.session_token=production")).toBe(true);
    expect(cookieHasAmblaSession("ambla.guest_session=guest")).toBe(true);
    expect(cookieHasAmblaSession("ambla.guest_recovery=opaque")).toBe(true);
    expect(cookieHasAmblaSession("theme=dark")).toBe(false);
  });

  it("keeps health probes outside public API rate limits", () => {
    expect(isRateLimitExemptPath("/health/live")).toBe(true);
    expect(isRateLimitExemptPath("/health/ready")).toBe(true);
    expect(isRateLimitExemptPath("/v1/auth/methods")).toBe(false);

    const limiter = createFixedWindowRateLimiter({
      limit: PUBLIC_API_LIMIT,
      windowMs: 60_000,
    });
    for (let attempt = 0; attempt < PUBLIC_API_LIMIT; attempt += 1) {
      expect(limiter.take("203.0.113.10").allowed).toBe(true);
    }
    expect(limiter.take("203.0.113.10")).toMatchObject({
      allowed: false,
      retryAfterSeconds: expect.any(Number),
    });
    expect(AUTHENTICATED_API_LIMIT).toBe(300);
  });
});
