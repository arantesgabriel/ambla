import { beforeEach, describe, expect, it, vi } from "vitest";

import { requestJson } from "./api";
import { clearPendingGuestClaim } from "./guest-claim";
import { clearTripDraft } from "./trip-draft";
import {
  DEFAULT_AUTHENTICATED_DESTINATION,
  completePendingGuestClaim,
  fetchExperienceContext,
  preserveAdditionalTripIntent,
  recoverGuestIdentity,
  requestMagicLink,
  restoreAdditionalTripIntent,
  sanitizeReturnTo,
  signOutCurrentGuestDevice,
  signOutRegisteredUser,
} from "./auth";

vi.mock("./api", async (importOriginal) => {
  const original = await importOriginal<typeof import("./api")>();
  return { ...original, requestJson: vi.fn() };
});
vi.mock("./guest-claim", () => ({
  clearPendingGuestClaim: vi.fn(),
  readPendingGuestClaim: vi.fn(),
  rememberPendingGuestClaim: vi.fn(),
}));
vi.mock("./trip-draft", () => ({ clearTripDraft: vi.fn() }));

beforeEach(() => {
  vi.mocked(requestJson).mockReset();
  vi.mocked(clearPendingGuestClaim).mockReset();
  vi.mocked(clearTripDraft).mockReset();
  vi.stubGlobal("window", { location: { origin: "https://ambla.test" } });
});

describe("sanitizeReturnTo", () => {
  it("keeps same-origin paths", () => {
    expect(sanitizeReturnTo("/trips/new")).toBe("/trips/new");
    expect(sanitizeReturnTo("/trips/abc/itinerary?day=2")).toBe("/trips/abc/itinerary?day=2");
    expect(sanitizeReturnTo("/trips/abc/itinerary")).toBe("/trips/abc/itinerary");
  });

  it("falls back to the product home when missing", () => {
    expect(sanitizeReturnTo(null)).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo(undefined)).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
  });

  it("rejects absolute, protocol-relative and escaped destinations", () => {
    expect(sanitizeReturnTo("https://evil.example")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("//evil.example")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("/\\evil.example")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("javascript:alert(1)")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
  });

  it("rejects authentication callbacks and destinations containing credentials", () => {
    expect(sanitizeReturnTo("/login?token=secret")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("/trips/abc?token=secret")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("/v1/auth/callback?code=secret")).toBe(
      DEFAULT_AUTHENTICATED_DESTINATION,
    );
  });

  it("honors an explicit fallback", () => {
    expect(sanitizeReturnTo(null, "/trips/new")).toBe("/trips/new");
  });
});

describe("registered logout", () => {
  it("revokes the server session before returning to the public entry", async () => {
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign, origin: "https://ambla.test" } });
    vi.mocked(requestJson).mockResolvedValue({ data: {}, ok: true, status: 200 });

    await expect(signOutRegisteredUser()).resolves.toBe(true);

    expect(requestJson).toHaveBeenCalledWith("/v1/auth/sign-out", { method: "POST" });
    expect(assign).toHaveBeenCalledWith("/");
  });

  it("is retryable when session revocation fails", async () => {
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign, origin: "https://ambla.test" } });
    vi.mocked(requestJson).mockResolvedValue({ data: {}, ok: false, status: 503 });

    await expect(signOutRegisteredUser()).resolves.toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });
});

describe("Guest device logout", () => {
  it("clears Guest browser state only after server revocation succeeds", async () => {
    const assign = vi.fn();
    const clear = vi.fn();
    vi.stubGlobal("window", { location: { assign, origin: "https://ambla.test" } });
    vi.stubGlobal("sessionStorage", { clear });
    vi.mocked(requestJson).mockResolvedValue({ data: {}, ok: true, status: 204 });

    await expect(signOutCurrentGuestDevice()).resolves.toBe(true);

    expect(requestJson).toHaveBeenCalledWith("/v1/identity/guest/sign-out", { method: "POST" });
    expect(clearPendingGuestClaim).toHaveBeenCalledOnce();
    expect(clearTripDraft).toHaveBeenCalledOnce();
    expect(clear).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith("/");
  });

  it("keeps navigation retryable when Guest revocation fails", async () => {
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign, origin: "https://ambla.test" } });
    vi.mocked(requestJson).mockResolvedValue({ data: {}, ok: false, status: 503 });

    await expect(signOutCurrentGuestDevice()).resolves.toBe(false);
    expect(assign).not.toHaveBeenCalled();
    expect(clearTripDraft).not.toHaveBeenCalled();
  });
});

describe("Guest identity recovery", () => {
  it("posts the recovery cookie without exposing a secret in the client", async () => {
    vi.mocked(requestJson).mockResolvedValue({ data: {}, ok: true, status: 204 });
    await expect(recoverGuestIdentity()).resolves.toBe(true);
    expect(requestJson).toHaveBeenCalledWith("/v1/identity/guest/recover", { method: "POST" });
  });
});

describe("requestMagicLink", () => {
  it("preserves the generic success response for accepted requests", async () => {
    vi.mocked(requestJson).mockResolvedValue({ data: {}, ok: true, status: 202 });

    await expect(requestMagicLink("traveler@example.com", "/home")).resolves.toEqual({
      detail: "If that email can receive mail, we sent a sign-in link.",
      ok: true,
    });
  });

  it("surfaces retry guidance for rate limits and provider failures", async () => {
    vi.mocked(requestJson)
      .mockResolvedValueOnce({
        data: { detail: "Too many requests. Try again later." },
        ok: false,
        status: 429,
      })
      .mockResolvedValueOnce({ data: {}, ok: false, status: 503 });

    await expect(requestMagicLink("traveler@example.com", "/home")).resolves.toEqual({
      detail: "Too many requests. Try again later.",
      ok: false,
    });
    await expect(requestMagicLink("traveler@example.com", "/home")).resolves.toEqual({
      detail: "We couldn't send a sign-in link right now. Please try again shortly.",
      ok: false,
    });
  });
});

describe("experience context", () => {
  it("returns the Guest projection without requiring a CurrentUser", async () => {
    vi.mocked(requestJson).mockResolvedValue({
      data: {
        actor: { guestIdentityId: "guest-ana", kind: "guest" },
        capabilities: [],
        destination: "/home",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "GUEST",
      },
      ok: true,
      status: 200,
    });

    await expect(fetchExperienceContext()).resolves.toMatchObject({ registration: "GUEST" });
    expect(requestJson).toHaveBeenCalledWith("/v1/experience?intent=return-to-product");
  });
});

describe("additional-Trip continuation", () => {
  const intent = {
    action: "CREATE_TRIP" as const,
    destination: "/trips/new" as const,
    draft: { defaultCurrency: "USD", destination: "Kyoto", name: "Japan" },
    expiresAt: "2026-08-25T12:00:00.000Z",
    kind: "plan-trip" as const,
  };

  it("preserves only the fixed action and internal destination", async () => {
    vi.mocked(requestJson).mockResolvedValue({ data: intent, ok: true, status: 201 });

    await expect(preserveAdditionalTripIntent(intent.draft)).resolves.toEqual(intent);
    expect(requestJson).toHaveBeenCalledWith("/v1/entry-intents/additional-trip", {
      body: JSON.stringify({
        action: "CREATE_TRIP",
        destination: "/trips/new",
        draft: intent.draft,
        kind: "plan-trip",
      }),
      method: "PUT",
    });
  });

  it("rejects a malformed or attacker-controlled restoration response", async () => {
    vi.mocked(requestJson).mockResolvedValue({
      data: { ...intent, destination: "https://attacker.example" },
      ok: true,
      status: 200,
    });

    await expect(restoreAdditionalTripIntent()).resolves.toBeUndefined();
  });
});

describe("progressive registration completion", () => {
  it("uses the atomic continuation result and clears browser draft state after commit", async () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", {
      dispatchEvent,
      location: { origin: "https://ambla.test" },
    });
    vi.mocked(requestJson).mockResolvedValue({
      data: {
        affectedTripIds: ["trip-old"],
        continuation: {
          action: "CREATE_TRIP",
          destination: "/trips/trip-new/itinerary",
          tripId: "trip-new",
        },
        outcome: "upgraded",
        status: "registered",
      },
      ok: true,
      status: 200,
    });

    await expect(completePendingGuestClaim()).resolves.toBe("/trips/trip-new/itinerary");

    expect(clearTripDraft).toHaveBeenCalledOnce();
    expect(clearPendingGuestClaim).toHaveBeenCalledOnce();
    expect(dispatchEvent).toHaveBeenCalledOnce();
  });

  it("keeps browser state and surfaces a retryable failure when the transaction fails", async () => {
    vi.mocked(requestJson).mockResolvedValue({ data: {}, ok: false, status: 503 });

    await expect(completePendingGuestClaim()).rejects.toThrow("Guest experience is unchanged");

    expect(clearTripDraft).not.toHaveBeenCalled();
    expect(clearPendingGuestClaim).not.toHaveBeenCalled();
  });
});
