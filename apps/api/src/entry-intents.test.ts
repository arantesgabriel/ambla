import {
  EntryIntentExpiredError,
  UnsafeEntryIntentDestinationError,
  hashSecret,
} from "@ambla/application";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildApi } from "./app.js";

const apis: ReturnType<typeof buildApi>[] = [];

afterEach(async () => {
  await Promise.all(apis.splice(0).map((api) => api.close()));
});

function build(options?: { feature?: boolean; occupied?: boolean; registered?: boolean }) {
  const createGuestOwnedTrip = vi.fn();
  const preserveAdditionalTrip = vi.fn(async (input) => ({
    action: "CREATE_TRIP" as const,
    browserBindingHash: input.browserBindingHash,
    createdAt: new Date("2026-08-24T12:00:00.000Z"),
    destination: "/trips/new" as const,
    draft: input.draft,
    expiresAt: new Date("2026-08-25T12:00:00.000Z"),
    guestIdentityId: input.guestIdentityId,
    id: "intent-1",
    kind: "plan-trip" as const,
    updatedAt: new Date("2026-08-24T12:00:00.000Z"),
  }));
  const restoreAdditionalTrip = vi.fn(async () => ({
    action: "CREATE_TRIP" as const,
    browserBindingHash: "hidden",
    createdAt: new Date("2026-08-24T12:00:00.000Z"),
    destination: "/trips/new" as const,
    draft: { defaultCurrency: "USD", destination: "Kyoto", name: "Japan" },
    expiresAt: new Date("2026-08-25T12:00:00.000Z"),
    guestIdentityId: "guest-1",
    id: "intent-1",
    kind: "plan-trip" as const,
    updatedAt: new Date("2026-08-24T12:00:00.000Z"),
  }));
  const cancelAdditionalTrip = vi.fn(async () => undefined);
  const api = buildApi({
    auth: {
      auth: { handler: async () => new Response(null, { status: 404 }) },
      currentUser: async () =>
        options?.registered
          ? {
              ok: true as const,
              provider: "magic-link" as const,
              user: {
                authUserId: "auth-1",
                createdAt: new Date("2026-08-24T12:00:00.000Z"),
                displayName: "Ana",
                id: "user-1",
              },
            }
          : { ok: false as const },
      googleEnabled: true,
      requestMagicLink: async () => ({ status: "accepted" as const }),
      secureCookies: false,
    } as never,
    corsOrigins: ["https://app.example"],
    enableProgressiveIdentity: options?.feature ?? true,
    entryIntents: { cancelAdditionalTrip, preserveAdditionalTrip, restoreAdditionalTrip },
    logger: false,
    readiness: { check: async () => undefined },
    trips: {
      createGuestOwnedTrip,
      getExperienceCapabilities: async () => [
        {
          id: "CREATE_TRIP",
          ...(options?.occupied === false
            ? { state: "AVAILABLE" }
            : {
                reason: "REGISTER_TO_CREATE_ANOTHER_TRIP",
                state: "REGISTRATION_REQUIRED",
              }),
        },
      ],
      resolveGuestSession: async () => ({
        actor: { guestIdentityId: "guest-1", kind: "guest" as const },
        ok: true as const,
        participant: {},
        session: {},
      }),
    } as never,
  });
  apis.push(api);
  return {
    api,
    cancelAdditionalTrip,
    createGuestOwnedTrip,
    preserveAdditionalTrip,
    restoreAdditionalTrip,
  };
}

const body = {
  action: "CREATE_TRIP",
  destination: "/trips/new",
  draft: { defaultCurrency: "USD", destination: "Kyoto", name: "Japan" },
  kind: "plan-trip",
};

describe("additional-Trip EntryIntent API", () => {
  it("preserves an occupied Guest's draft against the active browser credential", async () => {
    const { api, preserveAdditionalTrip } = build();
    const response = await api.inject({
      headers: { cookie: "ambla.guest_session=guest-secret", origin: "https://app.example" },
      method: "PUT",
      payload: body,
      url: "/v1/entry-intents/additional-trip",
    });

    expect(response.statusCode, response.body).toBe(201);
    expect(response.json()).toEqual({
      ...body,
      expiresAt: "2026-08-25T12:00:00.000Z",
    });
    expect(response.body).not.toContain("guest-secret");
    expect(preserveAdditionalTrip).toHaveBeenCalledWith(
      expect.objectContaining({
        browserBindingHash: hashSecret("guest-secret"),
        guestIdentityId: "guest-1",
      }),
    );
  });

  it("restores the same intent after registered auth while the Guest credential coexists", async () => {
    const { api } = build({ registered: true });
    const response = await api.inject({
      headers: { cookie: "ambla.guest_session=guest-secret", origin: "https://app.example" },
      method: "GET",
      url: "/v1/entry-intents/additional-trip",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject(body);
    expect(response.body).not.toMatch(/binding|guestIdentity|intent-1/i);
  });

  it("denies missing Guest credentials and a gate that is not policy-required", async () => {
    const anonymous = build().api;
    const noCredential = await anonymous.inject({
      method: "PUT",
      payload: body,
      url: "/v1/entry-intents/additional-trip",
    });
    expect(noCredential.statusCode, noCredential.body).toBe(401);

    const available = build({ occupied: false }).api;
    const notGated = await available.inject({
      headers: { cookie: "ambla.guest_session=guest-secret", origin: "https://app.example" },
      method: "PUT",
      payload: body,
      url: "/v1/entry-intents/additional-trip",
    });
    expect(notGated.statusCode).toBe(409);
    expect(notGated.json()).toMatchObject({
      type: "https://ambla.app/problems/additional-trip-gate-not-required",
    });
  });

  it("keeps the API dark behind the Progressive Identity feature gate", async () => {
    const { api } = build({ feature: false });
    const response = await api.inject({
      headers: { cookie: "ambla.guest_session=guest-secret", origin: "https://app.example" },
      method: "PUT",
      payload: body,
      url: "/v1/entry-intents/additional-trip",
    });
    expect(response.statusCode).toBe(404);
  });

  it("returns canonical problems for unsafe and expired continuation state", async () => {
    const unsafe = build();
    unsafe.preserveAdditionalTrip.mockRejectedValueOnce(
      new UnsafeEntryIntentDestinationError(),
    );
    const unsafeResponse = await unsafe.api.inject({
      headers: { cookie: "ambla.guest_session=guest-secret", origin: "https://app.example" },
      method: "PUT",
      payload: { ...body, destination: "https://attacker.example" },
      url: "/v1/entry-intents/additional-trip",
    });
    expect(unsafeResponse.statusCode).toBe(400);
    expect(unsafeResponse.json()).toMatchObject({
      type: "https://ambla.app/problems/unsafe-entry-intent-destination",
    });

    const expired = build();
    expired.restoreAdditionalTrip.mockRejectedValueOnce(new EntryIntentExpiredError());
    const expiredResponse = await expired.api.inject({
      headers: { cookie: "ambla.guest_session=guest-secret" },
      method: "GET",
      url: "/v1/entry-intents/additional-trip",
    });
    expect(expiredResponse.statusCode).toBe(410);
    expect(expiredResponse.json()).toMatchObject({
      type: "https://ambla.app/problems/entry-intent-expired",
    });
  });

  it("cancels only the current browser's resumable intent", async () => {
    const current = build();
    const response = await current.api.inject({
      headers: { cookie: "ambla.guest_session=guest-secret", origin: "https://app.example" },
      method: "DELETE",
      url: "/v1/entry-intents/additional-trip",
    });
    expect(response.statusCode).toBe(204);
    expect(current.cancelAdditionalTrip).toHaveBeenCalledWith(hashSecret("guest-secret"));
  });

  it("denies a manual second-Trip command server-side with a registration gate problem", async () => {
    const { api, createGuestOwnedTrip } = build();
    const response = await api.inject({
      headers: { cookie: "ambla.guest_session=guest-secret", origin: "https://app.example" },
      method: "POST",
      payload: body.draft,
      url: "/v1/trips",
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({
      type: "https://ambla.app/problems/registration-required-additional-trip",
    });
    expect(createGuestOwnedTrip).not.toHaveBeenCalled();
  });
});
