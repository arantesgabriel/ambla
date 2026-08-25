import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTHENTICATED_API_LIMIT } from "@ambla/application";

import { CREDENTIAL_VALIDATION_IP_LIMIT, buildApi, type ReadinessProbe } from "./app.js";
import { createCredentialValidationRateLimiter } from "./security.js";

const openApis = [] as ReturnType<typeof buildApi>[];

afterEach(async () => {
  await Promise.all(openApis.splice(0).map(async (api) => api.close()));
});

function buildWithProbe(readiness: ReadinessProbe) {
  const api = buildApi({
    corsOrigins: ["https://allowed.example"],
    logger: false,
    readiness,
    readinessTimeoutMs: 25,
  });
  openApis.push(api);
  return api;
}

describe("API health boundary", () => {
  it("signs out only the presented Guest device, expires its cookie, and is replay-safe", async () => {
    const signOutCurrentGuest = vi
      .fn()
      .mockResolvedValueOnce({ outcome: "revoked" as const })
      .mockResolvedValueOnce({ outcome: "already-unauthenticated" as const });
    const outcomes: string[] = [];
    const api = buildApi({
      auth: {
        auth: { handler: async () => new Response(null, { status: 404 }) },
        currentUser: async () => ({ ok: false as const }),
        googleEnabled: false,
        requestMagicLink: async () => ({ status: "accepted" as const }),
        secureCookies: false,
      } as never,
      corsOrigins: ["https://allowed.example"],
      enableProgressiveIdentity: true,
      logger: false,
      onGuestLogout: (outcome) => outcomes.push(outcome),
      readiness: { check: async () => undefined },
      trips: {
        resolveGuestSession: async () => ({
          actor: { guestIdentityId: "guest-ana", kind: "guest" as const },
          ok: true as const,
          participant: {},
          session: {},
        }),
        signOutCurrentGuest,
      } as never,
    });
    openApis.push(api);

    for (const expectedOutcome of ["revoked", "already-unauthenticated"]) {
      const response = await api.inject({
        headers: {
          cookie: "ambla.guest_session=guest-secret",
          origin: "https://allowed.example",
        },
        method: "POST",
        url: "/v1/identity/guest/sign-out",
      });
      expect(response.statusCode).toBe(204);
      expect(response.headers["set-cookie"]).toContain("Max-Age=0");
      expect(response.body).toBe("");
      expect(outcomes.at(-1)).toBe(expectedOutcome);
    }
    expect(signOutCurrentGuest).toHaveBeenNthCalledWith(1, "guest-secret");
  });

  it("recovers a Guest from the recovery cookie and refuses CSRF and missing proof generically", async () => {
    const recoverGuestIdentity = vi.fn().mockResolvedValue({
      guestRecoveryToken: "rotated",
      guestSessionToken: "session-2",
    });
    const options = {
      auth: {
        auth: { handler: async () => new Response(null, { status: 404 }) },
        currentUser: async () => ({ ok: false as const }),
        googleEnabled: false,
        requestMagicLink: async () => ({ status: "accepted" as const }),
        secureCookies: false,
      } as never,
      corsOrigins: ["https://allowed.example"],
      enableProgressiveIdentity: true,
      logger: false as const,
      readiness: { check: async () => undefined },
      trips: {
        recoverGuestIdentity,
        resolveGuestSession: async () => ({ ok: false as const }),
      } as never,
    };
    const api = buildApi(options);
    openApis.push(api);

    const recovered = await api.inject({
      headers: {
        cookie: "ambla.guest_recovery=proof",
        origin: "https://allowed.example",
      },
      method: "POST",
      url: "/v1/identity/guest/recover",
    });
    expect(recovered.statusCode).toBe(204);
    expect(JSON.stringify(recovered.headers)).not.toMatch(/proof/);
    expect(recoverGuestIdentity).toHaveBeenCalledWith({ ip: expect.any(String), recoveryToken: "proof" });

    expect(
      await api.inject({
        headers: { cookie: "ambla.guest_recovery=proof" },
        method: "POST",
        url: "/v1/identity/guest/recover",
      }),
    ).toMatchObject({ statusCode: 403 });

    const missing = await api.inject({
      headers: { origin: "https://allowed.example" },
      method: "POST",
      url: "/v1/identity/guest/recover",
    });
    expect(missing.statusCode).toBe(401);
    expect(missing.json()).toMatchObject({
      detail: "This recovery request could not be completed.",
    });
  });

  it("keeps Guest sign-out feature-gated and protected by trusted Origin", async () => {
    const options = {
      auth: {
        auth: { handler: async () => new Response(null, { status: 404 }) },
        currentUser: async () => ({ ok: false as const }),
        googleEnabled: false,
        requestMagicLink: async () => ({ status: "accepted" as const }),
        secureCookies: false,
      } as never,
      corsOrigins: ["https://allowed.example"],
      logger: false as const,
      readiness: { check: async () => undefined },
      trips: { resolveGuestSession: async () => ({ ok: false as const }) } as never,
    };
    const disabled = buildApi(options);
    openApis.push(disabled);
    expect(
      await disabled.inject({
        headers: { cookie: "ambla.guest_session=secret", origin: "https://allowed.example" },
        method: "POST",
        url: "/v1/identity/guest/sign-out",
      }),
    ).toMatchObject({ statusCode: 404 });
    expect(
      await disabled.inject({
        headers: { cookie: "ambla.guest_recovery=proof", origin: "https://allowed.example" },
        method: "POST",
        url: "/v1/identity/guest/recover",
      }),
    ).toMatchObject({ statusCode: 404 });

    const enabled = buildApi({ ...options, enableProgressiveIdentity: true });
    openApis.push(enabled);
    expect(
      await enabled.inject({
        headers: { cookie: "ambla.guest_session=secret" },
        method: "POST",
        url: "/v1/identity/guest/sign-out",
      }),
    ).toMatchObject({ statusCode: 403 });
  });

  it.each(["google", "magic-link"] as const)(
    "completes %s registration with both proofs and expires Guest cookie only after success",
    async (provider) => {
      const upgrade = vi.fn().mockResolvedValue({
        continuation: {
          action: "CREATE_TRIP" as const,
          destination: "/trips/trip-new/itinerary",
          entryIntentId: "intent-1",
          tripId: "trip-new",
        },
        guestIdentityId: "guest-ana",
        outcome: "upgraded" as const,
        participants: [{ participantId: "participant-1", revision: 2, tripId: "trip-old" }],
        upgradedAt: new Date("2026-08-24T12:00:00.000Z"),
        userId: "user-ana",
      });
      const user = {
        authUserId: "auth-user",
        createdAt: new Date("2026-08-23T12:00:00.000Z"),
        displayName: "Ana",
        id: "user-ana",
      };
      const api = buildApi({
        auth: {
          auth: { handler: async () => new Response(null, { status: 404 }) },
          currentUser: async () => ({ ok: true as const, provider, user }),
          googleEnabled: true,
          requestMagicLink: async () => ({ status: "accepted" as const }),
          secureCookies: false,
        } as never,
        corsOrigins: ["https://allowed.example"],
        enableProgressiveIdentity: true,
        identityUpgrade: upgrade,
        logger: false,
        readiness: { check: async () => undefined },
        trips: {
          resolveGuestUpgradeProof: async () => ({
            guestIdentityId: "guest-ana",
            sessionId: "guest-session-1",
          }),
          resolveGuestSession: async () =>
            provider === "magic-link"
              ? ({ ok: false as const } as const)
              : ({
                  actor: { guestIdentityId: "guest-ana", kind: "guest" as const },
                  ok: true as const,
                  participant: {},
                  session: { id: "guest-session-1" },
                } as const),
        } as never,
      });
      openApis.push(api);

      const response = await api.inject({
        headers: {
          cookie: "ambla.guest_session=guest-secret",
          "idempotency-key": "callback-1",
          origin: "https://allowed.example",
        },
        method: "POST",
        url: "/v1/identity/upgrade",
      });

      expect(response.statusCode).toBe(200);
      expect(response.headers["set-cookie"]).toContain("Max-Age=0");
      expect(response.json()).toEqual({
        affectedTripIds: ["trip-old"],
        continuation: {
          action: "CREATE_TRIP",
          destination: "/trips/trip-new/itinerary",
          tripId: "trip-new",
        },
        outcome: "upgraded",
        status: "registered",
      });
      expect(upgrade).toHaveBeenCalledWith(
        expect.objectContaining({
          guestIdentityId: "guest-ana",
          guestSessionId: "guest-session-1",
          idempotencyKey: "callback-1",
          userId: "user-ana",
        }),
      );
    },
  );

  it("keeps the Guest cookie when progressive registration fails", async () => {
    const api = buildApi({
      auth: {
        auth: { handler: async () => new Response(null, { status: 404 }) },
        currentUser: async () => ({
          ok: true as const,
          provider: "magic-link" as const,
          user: {
            authUserId: "auth-user",
            createdAt: new Date(),
            displayName: "Ana",
            id: "user-ana",
          },
        }),
        googleEnabled: false,
        requestMagicLink: async () => ({ status: "accepted" as const }),
        secureCookies: false,
      } as never,
      corsOrigins: ["https://allowed.example"],
      enableProgressiveIdentity: true,
      identityUpgrade: vi.fn().mockRejectedValue(new Error("transaction failed")),
      logger: false,
      readiness: { check: async () => undefined },
      trips: {
        resolveGuestUpgradeProof: async () => ({
          guestIdentityId: "guest-ana",
          sessionId: "guest-session-1",
        }),
        resolveGuestSession: async () => ({
          actor: { guestIdentityId: "guest-ana", kind: "guest" as const },
          ok: true as const,
          participant: {},
          session: { id: "guest-session-1" },
        }),
      } as never,
    });
    openApis.push(api);

    const response = await api.inject({
      headers: {
        cookie: "ambla.guest_session=guest-secret",
        origin: "https://allowed.example",
      },
      method: "POST",
      url: "/v1/identity/upgrade",
    });

    expect(response.statusCode).toBe(500);
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("projects Visitor, Guest and User through one ExperienceContext endpoint", async () => {
    const resolvedKinds: string[] = [];
    const user = {
      authUserId: "auth-user",
      createdAt: new Date("2026-08-23T12:00:00.000Z"),
      displayName: "Ana",
      id: "user-ana",
    };
    const api = buildApi({
      auth: {
        auth: { handler: async () => new Response(null, { status: 404 }) },
        currentUser: async (request: { headers: Record<string, unknown> }) =>
          request.headers["x-test-user"]
            ? { ok: true as const, provider: "magic-link" as const, user }
            : { ok: false as const },
        googleEnabled: false,
        requestMagicLink: async () => ({ status: "accepted" as const }),
        secureCookies: false,
      } as never,
      corsOrigins: ["https://allowed.example"],
      logger: false,
      onActorContextResolved: (kind) => resolvedKinds.push(kind),
      readiness: { check: async () => undefined },
      trips: {
        getExperienceCapabilities: async () => [],
        getOnboarding: async () => ({
          currentVersion: 1,
          required: false,
          requiredSteps: [],
        }),
        listTrips: async () => [],
        resolveGuestSession: async () => ({
          actor: { guestIdentityId: "guest-ana", kind: "guest" as const },
          ok: true as const,
          participant: {},
          session: {},
        }),
      } as never,
    });
    openApis.push(api);

    const visitor = await api.inject({ method: "GET", url: "/v1/experience" });
    const guest = await api.inject({
      headers: { cookie: "ambla.guest_session=guest-secret" },
      method: "GET",
      url: "/v1/experience",
    });
    const registered = await api.inject({
      headers: {
        cookie: "ambla.guest_session=guest-secret",
        "x-test-user": "yes",
      },
      method: "GET",
      url: "/v1/experience",
    });

    expect(visitor.json()).toMatchObject({ actor: { kind: "visitor" }, registration: "VISITOR" });
    expect(guest.json()).toMatchObject({
      actor: { guestIdentityId: "guest-ana", kind: "guest" },
      registration: "GUEST",
    });
    expect(registered.json()).toMatchObject({
      actor: { kind: "user", user: { id: "user-ana" } },
      registration: "REGISTERED",
    });
    expect(registered.body).not.toContain("guest-ana");
    expect(resolvedKinds).toEqual(["visitor", "guest", "user"]);
  });

  it("trusts forwarded client IP only from an explicitly configured proxy CIDR", async () => {
    const seenKeys: string[] = [];
    const api = buildApi({
      corsOrigins: ["https://allowed.example"],
      logger: false,
      publicRateLimiter: {
        take(key) {
          seenKeys.push(key);
          return { allowed: true, retryAfterSeconds: 0 };
        },
      },
      readiness: { check: async () => undefined },
      trustedProxyCidrs: ["127.0.0.1"],
    });
    openApis.push(api);

    await api.inject({
      headers: { "x-forwarded-for": "203.0.113.77" },
      method: "GET",
      remoteAddress: "127.0.0.1",
      url: "/",
    });

    expect(seenKeys).toEqual(["203.0.113.77"]);
  });

  it("serves the generated OpenAPI 3.1 contract from the live API", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({ method: "GET", url: "/openapi.json" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      openapi: "3.1.0",
      paths: {
        "/v1/trips": { get: expect.any(Object), post: expect.any(Object) },
        "/v1/trips/{tripId}/items/{itemId}": { patch: expect.any(Object) },
      },
    });
    expect(Object.keys(response.json().paths)).toHaveLength(76);
  });

  it("reports liveness without touching the database", async () => {
    const readiness = { check: vi.fn(async () => undefined) };
    const api = buildWithProbe(readiness);

    const response = await api.inject({ method: "GET", url: "/health/live" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ service: "ambla-api", status: "ok" });
    expect(readiness.check).not.toHaveBeenCalled();
  });

  it("reports readiness only after PostgreSQL responds", async () => {
    const readiness = { check: vi.fn(async () => undefined) };
    const api = buildWithProbe(readiness);

    const response = await api.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ checks: { database: "ok" }, status: "ok" });
    expect(JSON.stringify(response.json())).not.toMatch(/openrouter|google|places|weather|fuel/i);
    expect(readiness.check).toHaveBeenCalledOnce();
  });

  it("returns 503 when PostgreSQL is unavailable and ignores degradable providers", async () => {
    const alerts: unknown[] = [];
    const api = buildApi({
      corsOrigins: ["https://allowed.example"],
      logger: false,
      onOperationalAlert: (alert) => alerts.push(alert),
      readiness: {
        check: vi.fn(async () => {
          throw new Error("database is unavailable");
        }),
      },
    });
    openApis.push(api);

    const response = await api.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ checks: { database: "failed" }, status: "unavailable" });
    expect(alerts).toEqual([
      expect.objectContaining({ id: "db-unavailable", requestId: expect.any(String) }),
    ]);
  });

  it("bounds a stalled database probe and returns 503", async () => {
    const api = buildWithProbe({ check: vi.fn(() => new Promise<void>(() => undefined)) });
    const startedAt = performance.now();

    const response = await api.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(503);
    expect(performance.now() - startedAt).toBeLessThan(250);
  });

  it("allows configured origins and supports their preflight", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({
      headers: { origin: "https://allowed.example" },
      method: "GET",
      url: "/health/live",
    });
    const preflight = await api.inject({
      headers: {
        "access-control-request-method": "GET",
        origin: "https://allowed.example",
      },
      method: "OPTIONS",
      url: "/health/live",
    });

    expect(response.headers["access-control-allow-origin"]).toBe("https://allowed.example");
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers["access-control-allow-origin"]).toBe("https://allowed.example");
  });

  it("does not grant CORS access to unlisted origins", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({
      headers: { origin: "https://attacker.example" },
      method: "GET",
      url: "/health/live",
    });

    expect(response.headers).not.toHaveProperty("access-control-allow-origin");

    const preflight = await api.inject({
      headers: {
        "access-control-request-method": "GET",
        origin: "https://attacker.example",
      },
      method: "OPTIONS",
      url: "/health/live",
    });
    expect(preflight.headers).not.toHaveProperty("access-control-allow-origin");
  });

  it("accepts a safe incoming correlation id and returns it to the caller", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({
      headers: { "x-request-id": "request-123" },
      method: "GET",
      url: "/health/live",
    });

    expect(response.headers["x-request-id"]).toBe("request-123");
  });

  it("replaces an unsafe incoming correlation id", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({
      headers: { "x-request-id": "bad request id" },
      method: "GET",
      url: "/health/live",
    });

    expect(response.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("sets CSRF, CORS companion security headers on every response", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const response = await api.inject({ method: "GET", url: "/health/live" });

    expect(response.headers["strict-transport-security"]).toContain("max-age=");
    expect(response.headers["content-security-policy"]).toContain("default-src");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(response.headers["permissions-policy"]).toContain("geolocation=(self)");
  });

  it("rejects cookie-authenticated unsafe requests from unlisted origins", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const blocked = await api.inject({
      headers: {
        cookie: "ambla.session_token=opaque",
        origin: "https://attacker.example",
      },
      method: "POST",
      url: "/",
    });
    const allowed = await api.inject({
      headers: {
        cookie: "ambla.session_token=opaque",
        origin: "https://allowed.example",
      },
      method: "POST",
      url: "/",
    });

    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().type).toBe("https://ambla.app/problems/csrf");
    expect(allowed.statusCode).toBe(404);
  });

  it("fails closed when a cookie-authenticated unsafe request has no Origin or Referer", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const blocked = await api.inject({
      headers: { cookie: "ambla.session_token=opaque" },
      method: "POST",
      url: "/",
    });

    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().type).toBe("https://ambla.app/problems/csrf");
  });

  it("applies CSRF protection to Better Auth's production __Secure cookie", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });

    const blocked = await api.inject({
      headers: { cookie: "__Secure-ambla.session_token=opaque" },
      method: "POST",
      url: "/",
    });

    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().type).toBe("https://ambla.app/problems/csrf");
  });

  it("returns 429 with retry-after when the public API budget is exhausted", async () => {
    const { createFixedWindowRateLimiter } = await import("@ambla/application");
    const rateLimits: string[] = [];
    const api = buildApi({
      corsOrigins: ["https://allowed.example"],
      logger: false,
      onRateLimit: (event) => rateLimits.push(event.scope),
      publicRateLimiter: createFixedWindowRateLimiter({ limit: 2, windowMs: 60_000 }),
      readiness: { check: async () => undefined },
    });
    openApis.push(api);

    expect((await api.inject({ method: "GET", url: "/" })).statusCode).toBe(200);
    expect((await api.inject({ method: "GET", url: "/" })).statusCode).toBe(200);
    const limited = await api.inject({ method: "GET", url: "/" });
    const live = await api.inject({ method: "GET", url: "/health/live" });

    expect(limited.statusCode).toBe(429);
    expect(limited.headers["retry-after"]).toBeDefined();
    expect(limited.json().type).toBe("https://ambla.app/problems/rate-limited");
    expect(rateLimits).toEqual(["public"]);
    expect(live.statusCode).toBe(200);
  });

  it("does not let arbitrary cookies obtain or rotate authenticated rate-limit budgets", async () => {
    const { createFixedWindowRateLimiter } = await import("@ambla/application");
    const api = buildApi({
      authenticatedRateLimiter: createFixedWindowRateLimiter({ limit: 10, windowMs: 60_000 }),
      corsOrigins: ["https://allowed.example"],
      logger: false,
      publicRateLimiter: createFixedWindowRateLimiter({ limit: 1, windowMs: 60_000 }),
      readiness: { check: async () => undefined },
    });
    openApis.push(api);

    const first = await api.inject({
      headers: { cookie: "attacker-controlled=one" },
      method: "GET",
      remoteAddress: "203.0.113.20",
      url: "/",
    });
    const rotated = await api.inject({
      headers: { cookie: "attacker-controlled=two" },
      method: "GET",
      remoteAddress: "203.0.113.20",
      url: "/",
    });

    expect(first.statusCode).toBe(200);
    expect(rotated.statusCode).toBe(429);
  });

  it("keys authenticated budgets by a validated user identity instead of IP or cookie", async () => {
    const { createFixedWindowRateLimiter } = await import("@ambla/application");
    const currentUser = vi.fn(async () => ({
      ok: true as const,
      user: { id: "user-validated" },
    }));
    const api = buildApi({
      auth: {
        auth: { handler: async () => new Response(null, { status: 404 }) },
        currentUser,
        googleEnabled: false,
        requestMagicLink: async () => ({ status: "accepted" as const }),
      } as never,
      authenticatedRateLimiter: createFixedWindowRateLimiter({ limit: 1, windowMs: 60_000 }),
      corsOrigins: ["https://allowed.example"],
      logger: false,
      publicRateLimiter: createFixedWindowRateLimiter({ limit: 10, windowMs: 60_000 }),
      readiness: { check: async () => undefined },
    });
    openApis.push(api);

    const first = await api.inject({
      headers: { cookie: "ambla.session_token=first" },
      method: "GET",
      remoteAddress: "203.0.113.30",
      url: "/",
    });
    const second = await api.inject({
      headers: { cookie: "ambla.session_token=rotated" },
      method: "GET",
      remoteAddress: "203.0.113.31",
      url: "/",
    });

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(429);
    expect(currentUser).toHaveBeenCalledTimes(2);
  });

  it("bounds credential validation by IP before consulting session persistence", async () => {
    const { createFixedWindowRateLimiter } = await import("@ambla/application");
    const currentUser = vi.fn(async () => ({ ok: false as const }));
    const api = buildApi({
      auth: {
        auth: { handler: async () => new Response(null, { status: 404 }) },
        currentUser,
        googleEnabled: false,
        requestMagicLink: async () => ({ status: "accepted" as const }),
      } as never,
      authenticatedRateLimiter: createFixedWindowRateLimiter({ limit: 10, windowMs: 60_000 }),
      corsOrigins: ["https://allowed.example"],
      credentialValidationRateLimiter: createCredentialValidationRateLimiter({
        limit: 1,
        windowMs: 60_000,
      }),
      logger: false,
      publicRateLimiter: createFixedWindowRateLimiter({ limit: 1, windowMs: 60_000 }),
      readiness: { check: async () => undefined },
    });
    openApis.push(api);

    const first = await api.inject({
      headers: { cookie: "__Secure-ambla.session_token=first" },
      method: "GET",
      remoteAddress: "203.0.113.40",
      url: "/",
    });
    const blockedBeforeAuth = await api.inject({
      headers: { cookie: "__Secure-ambla.session_token=rotated" },
      method: "GET",
      remoteAddress: "203.0.113.40",
      url: "/",
    });

    expect(first.statusCode).toBe(200);
    expect(blockedBeforeAuth.statusCode).toBe(429);
    expect(currentUser).toHaveBeenCalledTimes(1);
  });

  it("keeps a general pre-auth IP ceiling after an actor exhausts its own budget", async () => {
    const { createFixedWindowRateLimiter } = await import("@ambla/application");
    const currentUser = vi.fn(async () => ({
      ok: true as const,
      user: { id: "user-validated" },
    }));
    const api = buildApi({
      auth: {
        auth: { handler: async () => new Response(null, { status: 404 }) },
        currentUser,
        googleEnabled: false,
        requestMagicLink: async () => ({ status: "accepted" as const }),
      } as never,
      authenticatedRateLimiter: createFixedWindowRateLimiter({ limit: 1, windowMs: 60_000 }),
      corsOrigins: ["https://allowed.example"],
      credentialValidationRateLimiter: createCredentialValidationRateLimiter({
        limit: 2,
        windowMs: 60_000,
      }),
      logger: false,
      publicRateLimiter: createFixedWindowRateLimiter({ limit: 1, windowMs: 60_000 }),
      readiness: { check: async () => undefined },
    });
    openApis.push(api);

    const first = await api.inject({
      headers: { cookie: "__Secure-ambla.session_token=valid" },
      method: "GET",
      remoteAddress: "203.0.113.50",
      url: "/",
    });
    const second = await api.inject({
      headers: { cookie: "__Secure-ambla.session_token=valid" },
      method: "GET",
      remoteAddress: "203.0.113.50",
      url: "/",
    });
    const blockedBeforeAnotherLookup = await api.inject({
      headers: { cookie: "__Secure-ambla.session_token=valid" },
      method: "GET",
      remoteAddress: "203.0.113.50",
      url: "/",
    });

    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(429);
    expect(blockedBeforeAnotherLookup.statusCode).toBe(429);
    expect(currentUser).toHaveBeenCalledTimes(2);
  });

  it("keeps the default pre-auth ceiling above the per-user contract", () => {
    expect(CREDENTIAL_VALIDATION_IP_LIMIT).toBeGreaterThan(AUTHENTICATED_API_LIMIT);
  });

  it("answers liveness inside the directional core API p95 budget", async () => {
    const api = buildWithProbe({ check: vi.fn(async () => undefined) });
    const samples: number[] = [];
    for (let index = 0; index < 20; index += 1) {
      const started = performance.now();
      const response = await api.inject({ method: "GET", url: "/health/live" });
      samples.push(performance.now() - started);
      expect(response.statusCode).toBe(200);
    }
    samples.sort((left, right) => left - right);
    expect(samples[18]).toBeLessThan(150);
  });
});
