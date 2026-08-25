import { OwnerInvariantError, type User } from "@ambla/domain";
import { describe, expect, it } from "vitest";

import { ConflictError, ForbiddenError } from "./errors.js";
import { MemoryTripWorkspace } from "./memory-trip-workspace.js";
import { hashSecret } from "./secrets.js";
import {
  createFixtureAlongRouteAdapter,
  createFixtureRoutingAdapter,
  FixtureProviderUnavailableError,
} from "./provider-fixtures.test-support.js";
import { createTripCommands } from "./trips.js";

const ana: User = {
  authUserId: "auth-ana",
  createdAt: new Date("2026-08-20T12:00:00.000Z"),
  displayName: "Ana",
  id: "user-ana",
};

const leo: User = {
  ...ana,
  authUserId: "auth-leo",
  displayName: "Leo",
  id: "user-leo",
};

function commands(workspace = new MemoryTripWorkspace()) {
  return {
    commands: createTripCommands({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      workspace,
    }),
    workspace,
  };
}

describe("private trip workspace", () => {
  it("restores the same GuestIdentity from a recovery credential and refuses nickname or replay", async () => {
    const { commands: trips, workspace } = commands();
    const created = await trips.createFirstGuestTrip({
      displayName: "Mia",
      draft: { defaultCurrency: "USD", name: "Lisbon" },
      idempotencyKey: "recover-guest-intent",
      sessionToken: "recover-guest-session-secret",
    });
    await trips.signOutCurrentGuest(created.guestSessionToken);
    const recovered = await trips.recoverGuestIdentity({
      ip: "127.0.0.1",
      recoveryToken: created.guestRecoveryToken ?? "",
    });
    const resolved = await trips.resolveGuestSession(recovered.guestSessionToken);
    expect(resolved.ok).toBe(true);
    if (resolved.ok && resolved.actor.kind === "guest") {
      expect(resolved.actor.guestIdentityId).toBe(created.guestIdentity.id);
    }
    await expect(
      trips.recoverGuestIdentity({ ip: "127.0.0.1", recoveryToken: created.guestRecoveryToken ?? "" }),
    ).rejects.toThrow(/could not be completed/i);
    expect(workspace.guestIdentities).toHaveLength(1);
  });

  it("reports Guest lifecycle candidates without deleting anything", async () => {
    const { commands: trips, workspace } = commands();
    await trips.createFirstGuestTrip({
      displayName: "Mia",
      draft: { defaultCurrency: "USD", name: "Lisbon" },
      idempotencyKey: "lifecycle-guest-intent",
      sessionToken: "lifecycle-guest-session-secret",
    });
    const report = await trips.reportGuestLifecycleCandidates();
    expect(report).toEqual({ candidates: 1, mutated: false });
    expect(workspace.lifecycleReports[0]?.wouldReleaseQuota).toBe(false);
    expect(workspace.guestIdentities).toHaveLength(1);
    expect(workspace.trips).toHaveLength(1);
  });
  it("persists and replays one atomic Guest-created Trip graph without creating a User", async () => {
    const { commands: trips, workspace } = commands();
    const input = {
      displayName: "Mia",
      draft: { defaultCurrency: "USD", destination: "Lisbon", name: "Lisbon together" },
      idempotencyKey: "guest-trip-intent-1234567890",
      sessionToken: "guest-session-secret-1234567890",
    };

    const [first, replay] = await Promise.all([
      trips.createFirstGuestTrip(input),
      trips.createFirstGuestTrip(input),
    ]);

    expect(replay.trip.id).toBe(first.trip.id);
    expect(replay.guestIdentity.id).toBe(first.guestIdentity.id);
    expect(workspace.trips).toHaveLength(1);
    expect(workspace.guestIdentities).toHaveLength(1);
    expect(workspace.guestSessions).toHaveLength(1);
    expect(workspace.participants).toHaveLength(1);
    expect(workspace.participants[0]).toMatchObject({
      guestIdentityId: first.guestIdentity.id,
      isOwner: true,
    });
    expect(workspace.participants[0]).not.toHaveProperty("userId");
    expect(first.guestRecoveryToken).toEqual(expect.any(String));
    expect(first.trip).toMatchObject({
      creationOrigin: "GUEST",
      guestCreatedByIdentityId: first.guestIdentity.id,
    });
  });

  it("completes Guest onboarding idempotently without changing Trip permission", async () => {
    const { commands: trips, workspace } = commands();
    const created = await trips.createFirstGuestTrip({
      displayName: "Mia",
      draft: { defaultCurrency: "USD", name: "Lisbon" },
      idempotencyKey: "onboarding-guest-trip-intent",
      sessionToken: "onboarding-guest-session-secret",
    });
    const actor = { guestIdentityId: created.guestIdentity.id, kind: "guest" as const };
    const accessBefore = workspace.participants[0]?.accessLevel;

    const [first, replay] = await Promise.all([
      trips.completeOnboarding({ actor, intent: "plan-trip", version: 1 }),
      trips.completeOnboarding({ actor, intent: "plan-trip", version: 1 }),
    ]);

    expect(replay).toEqual(first);
    expect(first.completedIntents).toContain("plan-trip");
    expect(workspace.participants[0]?.accessLevel).toBe(accessBefore);
  });

  it("saves a draft as a private trip with exactly one active owner", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", destination: "Lisbon", name: "Lisbon together" },
      user: ana,
    });

    expect(trip.administrativeState).toBe("OPEN");
    expect(trip.startDate).toBeUndefined();
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(loaded.participants).toHaveLength(1);
    expect(loaded.participants[0]).toMatchObject({
      isOwner: true,
      state: "ACTIVE",
      userId: ana.id,
    });
    expect(loaded.phase).toBe("PLANNING");
    expect(loaded.destinations[0]?.name).toBe("Lisbon");
  });

  it("lets the owner reopen the trip and forbids an outsider", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Kyoto" },
      user: ana,
    });
    const listed = await trips.listTrips({ user: ana });
    expect(listed[0]?.id).toBe(trip.id);
    await expect(trips.getTrip({ tripId: trip.id, user: leo })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it("refuses leaving the only active owner", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Kyoto" },
      user: ana,
    });
    await expect(trips.leave({ tripId: trip.id, user: ana })).rejects.toBeInstanceOf(
      OwnerInvariantError,
    );
  });
});

describe("manual itinerary commands", () => {
  it("creates Free Time, reorders without drag, skips history, and deletes from the plan", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon together" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    const first = await trips.createItem({
      dayId: day.id,
      title: "Tram 28",
      tripId: trip.id,
      type: "ACTIVITY",
      user: ana,
    });
    const free = await trips.createItem({
      dayId: day.id,
      durationMinutes: 90,
      title: "Free afternoon",
      tripId: trip.id,
      type: "FREE_TIME",
      user: ana,
    });
    await trips.moveItem({ direction: "up", itemId: free.item.id, tripId: trip.id, user: ana });
    const skipped = await trips.skipItem({ itemId: first.item.id, tripId: trip.id, user: ana });
    const deleted = await trips.deleteItem({ itemId: free.item.id, tripId: trip.id, user: ana });
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });

    expect(skipped.item.status).toBe("SKIPPED");
    expect(loaded.items.find((item) => item.id === first.item.id)?.status).toBe("SKIPPED");
    expect(loaded.items.find((item) => item.id === free.item.id)?.deletedAt).toBeDefined();
    expect(
      loaded.timeline.rows.some((row) => row.kind === "item" && row.title === "Free afternoon"),
    ).toBe(false);
    expect(loaded.timeline.rows.some((row) => row.kind === "item" && row.title === "Tram 28")).toBe(
      true,
    );
    expect(deleted.trip.revision).toBeGreaterThan(trip.revision);
  });

  it("rejects a stale revision", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon together" },
      user: ana,
    });
    await trips.createDay({ tripId: trip.id, user: ana });
    await expect(
      trips.createDay({ expectedRevision: trip.revision, tripId: trip.id, user: ana }),
    ).rejects.toMatchObject({ name: "ConflictError" });
  });
});

describe("collaboration commands", () => {
  it("does not count an invited Trip as the Guest creation slot and rejects a second owned Trip", async () => {
    const { commands: trips, workspace } = commands();
    const invitedTrip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Friends in Rome" },
      user: ana,
    });
    const share = await trips.createShareLink({ tripId: invitedTrip.id, user: ana });
    const joined = await trips.joinTrip({
      code: share.code,
      displayName: "Mia",
      ip: "127.0.0.1",
    });
    const actor = {
      guestIdentityId: joined.participant.guestIdentityId ?? "",
      kind: "guest" as const,
    };
    expect(await trips.getExperienceCapabilities({ actor, kind: "guest" })).toContainEqual({
      id: "CREATE_TRIP",
      state: "AVAILABLE",
    });

    const owned = await trips.createGuestOwnedTrip({
      actor,
      draft: { defaultCurrency: "USD", name: "Mia's trip" },
    });

    expect((await trips.listTrips({ actor })).map((trip) => trip.id)).toEqual(
      expect.arrayContaining([invitedTrip.id, owned.id]),
    );
    await workspace.consumeGuestAi(actor.guestIdentityId, 2, new Date());
    await workspace.consumeGuestAi(actor.guestIdentityId, 2, new Date());
    await expect(
      trips.createDay({ actor, title: "Manual day", tripId: owned.id }),
    ).resolves.toMatchObject({ day: { title: "Manual day" } });
    expect(await trips.getExperienceCapabilities({ actor, kind: "guest" })).toContainEqual({
      id: "MANUAL_PLANNING",
      state: "AVAILABLE",
    });
    await expect(
      trips.createGuestOwnedTrip({
        actor,
        draft: { defaultCurrency: "USD", name: "Another trip" },
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("refreshes GuestSession activity without writing Trip change history", async () => {
    const workspace = new MemoryTripWorkspace();
    let now = new Date("2026-08-20T12:00:00.000Z");
    const trips = createTripCommands({ clock: { now: () => now }, workspace });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon together" },
      user: ana,
    });
    const share = await trips.createShareLink({ tripId: trip.id, user: ana });
    const joined = await trips.joinTrip({ code: share.code, displayName: "Mia", ip: "127.0.0.1" });
    const changesBeforeResolution = workspace.changes.length;
    now = new Date("2026-08-21T01:00:00.000Z");

    const resolved = await trips.resolveGuestSession(joined.guestSessionToken ?? "");

    expect(resolved.ok).toBe(true);
    expect(workspace.changes).toHaveLength(changesBeforeResolution);
    expect(workspace.guestSessions[0]?.lastActiveAt).toEqual(now);
  });

  it("revokes only the presented GuestSession and is idempotent without Trip history", async () => {
    const workspace = new MemoryTripWorkspace();
    const now = new Date("2026-08-24T12:00:00.000Z");
    const trips = createTripCommands({ clock: { now: () => now }, workspace });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon together" },
      user: ana,
    });
    const share = await trips.createShareLink({ tripId: trip.id, user: ana });
    const joined = await trips.joinTrip({ code: share.code, displayName: "Mia", ip: "127.0.0.1" });
    const current = workspace.guestSessions[0];
    if (!current) throw new Error("Expected current GuestSession");
    workspace.guestSessions.push({
      ...current,
      id: "guest-session-other",
      tokenHash: hashSecret("other-device-secret"),
    });
    const changesBeforeLogout = workspace.changes.length;

    await expect(trips.signOutCurrentGuest(joined.guestSessionToken ?? "")).resolves.toEqual({
      outcome: "revoked",
    });
    await expect(trips.signOutCurrentGuest(joined.guestSessionToken ?? "")).resolves.toEqual({
      outcome: "already-unauthenticated",
    });

    expect(workspace.guestSessions.find((session) => session.id === current.id)?.revokedAt).toEqual(
      now,
    );
    expect(
      workspace.guestSessions.find((session) => session.id === "guest-session-other")?.revokedAt,
    ).toBeUndefined();
    expect(workspace.guestIdentities).toHaveLength(1);
    expect(workspace.participants.some((participant) => participant.guestIdentityId)).toBe(true);
    expect(workspace.changes).toHaveLength(changesBeforeLogout);
  });

  it("reuses one browser GuestIdentity when accepting another Trip invitation", async () => {
    const { commands: trips, workspace } = commands();
    const firstTrip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "First shared trip" },
      user: ana,
    });
    const firstShare = await trips.createShareLink({ tripId: firstTrip.id, user: ana });
    const firstJoin = await trips.joinTrip({
      code: firstShare.code,
      displayName: "Mia",
      ip: "127.0.0.1",
    });
    const actor = {
      guestIdentityId: firstJoin.participant.guestIdentityId ?? "",
      kind: "guest" as const,
    };
    const secondTrip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Second shared trip" },
      user: leo,
    });
    const secondShare = await trips.createShareLink({ tripId: secondTrip.id, user: leo });

    const secondJoin = await trips.joinTrip({
      actor,
      code: secondShare.code,
      displayName: "Mia elsewhere",
      ip: "127.0.0.2",
    });

    expect(secondJoin.outcome).toBe("created");
    expect(secondJoin.participant.guestIdentityId).toBe(actor.guestIdentityId);
    expect(secondJoin.guestSessionToken).toBeUndefined();
    expect(workspace.guestIdentities).toHaveLength(1);
    expect(workspace.guestSessions).toHaveLength(1);
    expect((await trips.listTrips({ actor })).map((trip) => trip.id)).toEqual(
      expect.arrayContaining([firstTrip.id, secondTrip.id]),
    );
  });

  it("keeps the Guest-created Trip invitation slot consumed across link rotation and departure", async () => {
    const { commands: trips } = commands();
    const created = await trips.createFirstGuestTrip({
      displayName: "Mia",
      draft: { defaultCurrency: "USD", name: "Mia's guest trip" },
      idempotencyKey: "guest-owner-invite-quota",
      sessionToken: "guest-owner-invite-session",
    });
    const owner = { guestIdentityId: created.guestIdentity.id, kind: "guest" as const };
    const firstShare = await trips.createShareLink({ actor: owner, tripId: created.trip.id });
    const first = await trips.joinTrip({
      code: firstShare.code,
      displayName: "Alex",
      ip: "127.0.0.3",
    });
    await trips.leave({
      actor: { guestIdentityId: first.participant.guestIdentityId ?? "", kind: "guest" },
      tripId: created.trip.id,
    });
    await trips.revokeShareLink({
      actor: owner,
      shareLinkId: firstShare.link.id,
      tripId: created.trip.id,
    });
    const rotated = await trips.createShareLink({ actor: owner, tripId: created.trip.id });

    await expect(
      trips.joinTrip({
        code: rotated.code,
        displayName: "Sam",
        ip: "127.0.0.4",
      }),
    ).rejects.toThrow("one travel companion");
  });

  it("never merges distinct Visitors that choose the same nickname", async () => {
    const { commands: trips, workspace } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Names can repeat" },
      user: ana,
    });
    const share = await trips.createShareLink({ tripId: trip.id, user: ana });

    const first = await trips.joinTrip({ code: share.code, displayName: "Alex", ip: "127.0.0.5" });
    const second = await trips.joinTrip({ code: share.code, displayName: "Alex", ip: "127.0.0.6" });

    expect(first.participant.guestIdentityId).not.toBe(second.participant.guestIdentityId);
    expect(workspace.guestIdentities.filter((guest) => guest.displayName === "Alex")).toHaveLength(2);
  });

  it("lets a guest join, set a priority, and claim the same participant", async () => {
    const { commands: trips, workspace } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon together" },
      user: ana,
    });
    const share = await trips.createShareLink({ tripId: trip.id, user: ana });
    const joined = await trips.joinTrip({
      code: share.code,
      displayName: "Mia",
      ip: "127.0.0.1",
    });
    expect(joined.participant.guestIdentityId).toBeDefined();
    expect(joined.guestSessionToken).toBeDefined();
    const guestActor = {
      guestIdentityId: joined.participant.guestIdentityId ?? "",
      kind: "guest" as const,
    };
    const item = await trips.createItem({
      title: "Pastéis",
      tripId: trip.id,
      type: "RESTAURANT",
      user: ana,
    });
    await trips.setPriority({
      itemId: item.item.id,
      level: "INTERESTED",
      tripId: trip.id,
      user: ana,
    });
    await trips.setPriority({
      actor: guestActor,
      itemId: item.item.id,
      level: "MUST_SEE",
      tripId: trip.id,
    });
    await expect(
      trips.createItem({ actor: guestActor, title: "Secret edit", tripId: trip.id, type: "PLACE" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      trips.updateItem({
        actor: guestActor,
        itemId: item.item.id,
        patch: { flexibility: { place: "FLEXIBLE" } },
        tripId: trip.id,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const claimed = await trips.claimGuest({
      guestIdentityId: joined.participant.guestIdentityId ?? "",
      user: leo,
    });
    expect(claimed.claimedByUserId).toBe(leo.id);
    const asLeo = await trips.getTrip({ tripId: trip.id, user: leo });
    expect(asLeo.participant.id).toBe(joined.participant.id);
    expect(asLeo.priorities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ level: "INTERESTED" }),
        expect.objectContaining({ level: "MUST_SEE" }),
      ]),
    );
    expect(workspace.guestSessions[0]?.revokedAt).toBeDefined();
  });

  it("explains invalid and revoked invites instead of a single opaque failure", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon together" },
      user: ana,
    });
    await expect(
      trips.joinTrip({ code: "NOPE12", displayName: "Mia", ip: "127.0.0.1" }),
    ).rejects.toThrow("isn't valid");

    const share = await trips.createShareLink({ tripId: trip.id, user: ana });
    await trips.revokeShareLink({
      shareLinkId: share.link.id,
      tripId: trip.id,
      user: ana,
    });
    await expect(
      trips.joinTrip({ code: share.code, displayName: "Mia", ip: "127.0.0.1" }),
    ).rejects.toThrow("turned off");
  });

  it("records independent flexibility, bookings, and mismatch without mutating booking facts", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Rome" },
      user: ana,
    });
    const item = await trips.createItem({
      flexibility: { date: "FLEXIBLE", place: "FIXED", startTime: "FLEXIBLE" },
      scheduledDate: "2026-09-08",
      startTime: "19:40",
      title: "Fiumicino arrival",
      tripId: trip.id,
      type: "TRANSPORT",
      user: ana,
    });
    const created = await trips.createBooking({
      components: [
        {
          startLocalDate: "2026-09-08",
          startLocalTime: "19:40",
          timezone: "Europe/Rome",
          tripItemId: item.item.id,
        },
      ],
      confirmationCode: "ABC123",
      status: "CONFIRMED",
      tripId: trip.id,
      type: "FLIGHT",
      user: ana,
    });
    const updated = await trips.updateItem({
      itemId: item.item.id,
      patch: { startTime: "20:00" },
      tripId: trip.id,
      user: ana,
    });
    const listed = await trips.listBookings({ tripId: trip.id, user: ana });
    expect(created.booking.components[0]?.timezone).toBe("Europe/Rome");
    expect(listed.bookings[0]?.confirmationCode).toBe("ABC123");
    expect(listed.bookings[0]?.components[0]?.startLocalTime).toBe("19:40");
    expect(updated.item.startTime).toBe("20:00");
    expect(listed.mismatches[0]).toMatchObject({ bookingId: created.booking.id });
    expect(listed.signals[0]?.detail).toMatch(/flexible plan dimensions/);
  });

  it("replays an idempotent create and records actor separately from execution source", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon together" },
      user: ana,
    });
    const first = await trips.createItem({
      idempotencyKey: "item-1",
      title: "Tram 28",
      tripId: trip.id,
      type: "ACTIVITY",
      user: ana,
    });
    const retry = await trips.createItem({
      idempotencyKey: "item-1",
      title: "Tram 28",
      tripId: trip.id,
      type: "ACTIVITY",
      user: ana,
    });
    const history = await trips.getHistory({ tripId: trip.id, user: ana });
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(retry.item.id).toBe(first.item.id);
    expect(loaded.items.filter((item) => item.deletedAt === undefined)).toHaveLength(1);
    expect(history[0]).toMatchObject({
      actorParticipantId: loaded.participant.id,
      executionSource: "MANUAL",
    });
  });
});

describe("map-aware planning commands", () => {
  it("adds a normalized place to an item and degrades search without a provider", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Rome" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    const search = await trips.searchPlaces({ query: "Colosseum", tripId: trip.id, user: ana });
    expect(search.degraded).toBe(true);
    expect(search.candidates).toEqual([]);

    const created = await trips.createItem({
      dayId: day.id,
      placeCandidate: {
        confidence: "TRUSTED_SOURCE",
        externalId: "ChIJcolosseum",
        latitude: 41.8902,
        longitude: 12.4922,
        name: "Colosseum",
        provider: "GOOGLE",
        source: {
          observedAt: new Date("2026-08-20T12:00:00.000Z"),
          provider: "GOOGLE",
          sourceType: "OFFICIAL_PROVIDER",
        },
      },
      title: "Visit Colosseum",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(created.item.placeId).toBeDefined();
    expect(loaded.places[0]?.name).toBe("Colosseum");
    expect(loaded.places[0]?.id).not.toBe("ChIJcolosseum");
  });

  it("connects two stops with a travel estimate and keeps original money when FX is missing", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    const first = await trips.createItem({
      dayId: day.id,
      placeCandidate: {
        confidence: "TRUSTED_SOURCE",
        externalId: "ChIJalfama",
        latitude: 38.713,
        longitude: -9.133,
        name: "Alfama",
        provider: "GOOGLE",
        source: {
          observedAt: new Date("2026-08-20T12:00:00.000Z"),
          provider: "GOOGLE",
          sourceType: "OFFICIAL_PROVIDER",
        },
      },
      title: "Alfama",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const second = await trips.createItem({
      dayId: day.id,
      placeCandidate: {
        confidence: "TRUSTED_SOURCE",
        externalId: "ChIJbelem",
        latitude: 38.697,
        longitude: -9.206,
        name: "Belém",
        provider: "GOOGLE",
        source: {
          observedAt: new Date("2026-08-20T12:00:00.000Z"),
          provider: "GOOGLE",
          sourceType: "OFFICIAL_PROVIDER",
        },
      },
      title: "Belém",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const created = await trips.createTravelLeg({
      destinationItemId: second.item.id,
      originItemId: first.item.id,
      originalCost: { amount: "8.00", currency: "EUR" },
      tripId: trip.id,
      user: ana,
    });
    const estimated = await trips.estimateTravelLeg({
      travelLegId: created.travelLeg.id,
      tripId: trip.id,
      user: ana,
    });
    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(estimated.travelLeg.originalCost).toEqual({ amount: "8.00", currency: "EUR" });
    expect(estimated.travelLeg.fxQuote).toBeUndefined();
    expect(estimated.travelLeg.estimate).toBeUndefined();
    expect(loaded.timeline.rows.some((row) => row.kind === "travel")).toBe(true);
  });
});

describe("ideas and inbox", () => {
  it("keeps a manual idea unplaced and moves it onto a day", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Lisbon together" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    const idea = await trips.createIdea({ title: "Miradouro", tripId: trip.id, user: ana });
    expect(idea.item.status).toBe("IDEA");
    expect(idea.item.dayId).toBeUndefined();
    const listed = await trips.listIdeas({ tripId: trip.id, user: ana });
    expect(listed.ideas.map((entry) => entry.id)).toContain(idea.item.id);
    const moved = await trips.moveItem({
      dayId: day.id,
      itemId: idea.item.id,
      tripId: trip.id,
      user: ana,
    });
    expect(moved.item.status).toBe("PLANNED");
    expect(moved.item.dayId).toBe(day.id);
    const after = await trips.listIdeas({ tripId: trip.id, user: ana });
    expect(after.ideas).toHaveLength(0);
  });

  it("lets PARTICIPATE capture inbox but not accept into the official plan", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Lisbon together" },
      user: ana,
    });
    const share = await trips.createShareLink({ tripId: trip.id, user: ana });
    const joined = await trips.joinTrip({
      code: share.code,
      displayName: "Mia",
      ip: "127.0.0.1",
    });
    const guestActor = {
      guestIdentityId: joined.participant.guestIdentityId ?? "",
      kind: "guest" as const,
    };
    const captured = await trips.captureInbox({
      actor: guestActor,
      text: "Sunset at Miradouro",
      tripId: trip.id,
    });
    expect(captured.status).toBe("RECOGNIZED");
    expect(captured.rawContent).toContain("Sunset at Miradouro");
    await expect(
      trips.acceptInbox({
        actor: guestActor,
        entryId: captured.id,
        target: "IDEA",
        tripId: trip.id,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const accepted = await trips.acceptInbox({
      entryId: captured.id,
      idempotencyKey: "inbox-accept-1",
      target: "IDEA",
      tripId: trip.id,
      user: ana,
    });
    expect(accepted.item?.status).toBe("IDEA");
    expect(accepted.entry.status).toBe("PROCESSED");
    expect(accepted.entry.rawContent).toContain("Sunset at Miradouro");
    const replay = await trips.acceptInbox({
      entryId: captured.id,
      idempotencyKey: "inbox-accept-1",
      target: "IDEA",
      tripId: trip.id,
      user: ana,
    });
    expect(replay.item?.id).toBe(accepted.item?.id);
    const dismissed = await trips.captureInbox({
      actor: guestActor,
      text: "Skip this",
      tripId: trip.id,
    });
    const closed = await trips.dismissInbox({
      actor: guestActor,
      entryId: dismissed.id,
      tripId: trip.id,
    });
    expect(closed.status).toBe("DISMISSED");
    expect(closed.rawContent).toBe("Skip this");
  });

  it("preserves a URL source when extraction fails and rejects private URLs", async () => {
    const workspace = new MemoryTripWorkspace();
    const trips = createTripCommands({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      inbox: {
        fetchUrl: async () => {
          throw Object.assign(new Error("Inbox timed out."), { name: "ProviderTimeoutError" });
        },
      },
      workspace,
    });
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Rome" },
      user: ana,
    });
    const captured = await trips.captureInbox({
      tripId: trip.id,
      url: "https://example.com/hotel",
      user: ana,
    });
    expect(captured.candidate?.extractionFailed).toBe(true);
    expect(captured.sourceUrl).toBe("https://example.com/hotel");
    await expect(
      trips.captureInbox({ tripId: trip.id, url: "http://127.0.0.1/admin", user: ana }),
    ).rejects.toMatchObject({ name: "UnsafeInboxUrlError" });
  });

  it("projects overview from source entities and does not treat Free Time as incomplete", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", destination: "Lisbon", name: "Lisbon together" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Arrival", tripId: trip.id, user: ana });
    await trips.createItem({
      dayId: day.id,
      durationMinutes: 90,
      title: "Free afternoon",
      tripId: trip.id,
      type: "FREE_TIME",
      user: ana,
    });
    await trips.captureInbox({ text: "Look this up later", tripId: trip.id, user: ana });
    const overview = await trips.getOverview({ tripId: trip.id, user: ana });
    expect(overview.nextAction.label).toBe("Review inbox");
    expect(overview.signals.some((signal) => /incomplete/i.test(signal.detail))).toBe(false);
    expect(JSON.stringify(overview)).not.toMatch(/score|efficiency/i);
  });

  it("projects Today Now/Next without completing an item from the clock", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: {
        defaultCurrency: "EUR",
        destination: "Rome",
        endDate: "2026-08-22",
        name: "Rome",
        startDate: "2026-08-18",
      },
      user: ana,
    });
    const { day } = await trips.createDay({
      date: "2026-08-20",
      title: "Centro",
      tripId: trip.id,
      user: ana,
    });
    await trips.createItem({
      dayId: day.id,
      endTime: "14:00",
      startTime: "11:00",
      title: "Colosseum",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    await trips.createItem({
      dayId: day.id,
      startTime: "19:30",
      title: "Roscioli",
      tripId: trip.id,
      type: "RESTAURANT",
      user: ana,
    });
    const today = await trips.getToday({ tripId: trip.id, user: ana });
    expect(today.phase).toBe("ACTIVE");
    expect(today.now.title).toBe("Colosseum");
    expect(today.next?.title).toBe("Roscioli");
    expect(today.now.status).toBe("PLANNED");
    expect(today.providersAvailable).toEqual({ ambla: false, location: false, maps: false });
    const overview = await trips.getOverview({ tripId: trip.id, user: ana });
    expect(overview.nextAction.label).toBe("Open Today");
    expect(overview.nextAction.href).toBe(`/trips/${trip.id}/today`);
  });

  it("assesses foreground location without persisting it and proposes delay as a preview", async () => {
    const { commands: trips, workspace } = commands();
    const trip = await trips.createPrivateTrip({
      draft: {
        defaultCurrency: "EUR",
        destination: "Rome",
        endDate: "2026-08-22",
        name: "Rome",
        startDate: "2026-08-18",
      },
      user: ana,
    });
    const { day } = await trips.createDay({
      date: "2026-08-20",
      title: "Centro",
      tripId: trip.id,
      user: ana,
    });
    await trips.createItem({
      dayId: day.id,
      startTime: "19:30",
      title: "Roscioli",
      tripId: trip.id,
      type: "RESTAURANT",
      user: ana,
    });
    const uniqueLat = 41.123456;
    const assessed = await trips.assessForegroundLocation({
      accuracyMeters: 18,
      latitude: uniqueLat,
      longitude: 12.123456,
      tripId: trip.id,
      user: ana,
    });
    expect(assessed.persisted).toBe(false);
    expect(JSON.stringify(workspace)).not.toContain(String(uniqueLat));
    const stale = await trips.assessForegroundLocation({
      accuracyMeters: 18,
      latitude: uniqueLat,
      longitude: 12.123456,
      observedAt: new Date("2026-08-20T11:00:00.000Z"),
      tripId: trip.id,
      user: ana,
    });
    expect(stale.mayInferDelay).toBe(false);
    const before = await trips.getTrip({ tripId: trip.id, user: ana });
    const proposed = await trips.proposeDelay({ delayMinutes: 40, tripId: trip.id, user: ana });
    expect(proposed.proposal.status).toBe("PRESENTED");
    expect(proposed.proposal.changeSet.operations[0]?.type).toBe("UPDATE_SCHEDULE");
    const reloaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(reloaded.trip.revision).toBe(before.trip.revision);
    expect(reloaded.items.some((item) => item.startTime === "19:30")).toBe(true);
  });
});

describe("road journey", () => {
  it("creates a versioned driving plan with distinct times, a protected anchor, and a replan version", async () => {
    const workspace = new MemoryTripWorkspace();
    const clock = { now: () => new Date("2026-08-20T12:00:00.000Z") };
    const routed = createTripCommands({
      clock,
      routes: createFixtureRoutingAdapter({
        confidence: "ESTIMATED",
        distanceMeters: 590_000,
        durationSeconds: 27_000,
        live: true,
        routeGeometryReference: "encoded-road-journey-polyline",
        source: {
          isOfficial: true,
          observedAt: new Date("2026-08-20T12:00:00.000Z"),
          provider: "GOOGLE_ROUTES",
          sourceType: "OFFICIAL_PROVIDER",
        },
      }),
      workspace,
    });
    const trip = await routed.createPrivateTrip({
      draft: { defaultCurrency: "BRL", name: "Road south" },
      user: ana,
    });
    const { day } = await routed.createDay({
      date: "2026-08-20",
      title: "Drive",
      tripId: trip.id,
      user: ana,
    });
    const origin = await routed.createItem({
      dayId: day.id,
      placeCandidate: {
        confidence: "TRUSTED_SOURCE",
        externalId: "ChIJudi",
        latitude: -18.918,
        longitude: -48.277,
        name: "Uberlândia",
        provider: "GOOGLE",
        source: {
          observedAt: new Date("2026-08-20T12:00:00.000Z"),
          provider: "GOOGLE",
          sourceType: "OFFICIAL_PROVIDER",
        },
      },
      startTime: "06:00",
      title: "Uberlândia",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const pickup = await routed.createItem({
      dayId: day.id,
      durationMinutes: 90,
      flexibility: { place: "FIXED", startTime: "FIXED" },
      startTime: "13:00",
      title: "Pick up Ana",
      tripId: trip.id,
      type: "CUSTOM",
      user: ana,
    });
    const destination = await routed.createItem({
      dayId: day.id,
      placeCandidate: {
        confidence: "TRUSTED_SOURCE",
        externalId: "ChIJsp",
        latitude: -23.55,
        longitude: -46.63,
        name: "São Paulo",
        provider: "GOOGLE",
        source: {
          observedAt: new Date("2026-08-20T12:00:00.000Z"),
          provider: "GOOGLE",
          sourceType: "OFFICIAL_PROVIDER",
        },
      },
      title: "São Paulo",
      tripId: trip.id,
      type: "PLACE",
      user: ana,
    });
    const created = await routed.createRoadJourney({
      activate: true,
      destinationItemId: destination.item.id,
      originItemId: origin.item.id,
      plannedDeparture: "06:00",
      profile: { stopPreference: "FEW" },
      stops: [{ itemId: pickup.item.id, purposes: ["PICKUP"] }],
      tripId: trip.id,
      user: ana,
    });
    expect(created.state).toBe("ACTIVE");
    expect(created.profile.stopPreference).toBe("FEW");
    expect(created.profile.detourTolerance).toBe("MODERATE");
    expect(created.drivingTimeLabel).toBe("~7h30 driving");
    expect(created.journeyTimeLabel).toBe("~9h journey");
    expect(created.arrivalLabel).toBe("Arrive ~15:00");
    expect(created.anchor?.title).toBe("Pick up Ana");
    expect(created.anchor?.protected).toBe(true);
    const replanned = await routed.replanRoadJourney({
      travelLegId: created.travelLegId,
      tripId: trip.id,
      user: ana,
    });
    expect(replanned.planVersion).toBe(2);
    const loaded = await routed.getJourney({ tripId: trip.id, user: ana });
    expect(loaded.planVersion).toBe(2);
    expect(loaded.anchor?.title).toBe("Pick up Ana");
    const failing = createTripCommands({
      clock,
      routes: {
        async compute() {
          throw new FixtureProviderUnavailableError("Live route estimates are unavailable.");
        },
      },
      workspace,
    });
    const degraded = await failing.replanRoadJourney({
      travelLegId: created.travelLegId,
      tripId: trip.id,
      user: ana,
    });
    expect(degraded.degraded).toBe(true);
    expect(degraded.planVersion).toBe(2);
    expect(degraded.drivingTimeLabel).toBe("~7h30 driving");
    const searching = createTripCommands({
      clock,
      places: createFixtureAlongRouteAdapter([
        {
          category: "coffee_shop",
          closed: false,
          confidence: "TRUSTED_SOURCE",
          detourMinutes: 4,
          externalId: "cafe",
          minutesAhead: 22,
          name: "Café da Serra",
          provider: "GOOGLE",
          source: {
            isOfficial: true,
            observedAt: new Date("2026-08-20T12:00:00.000Z"),
            provider: "GOOGLE",
            sourceType: "OFFICIAL_PROVIDER",
          },
        },
        {
          category: "coffee_shop",
          closed: false,
          confidence: "TRUSTED_SOURCE",
          detourMinutes: 3,
          externalId: "behind",
          minutesAhead: -10,
          name: "Behind cafe",
          provider: "GOOGLE",
          source: {
            isOfficial: true,
            observedAt: new Date("2026-08-20T12:00:00.000Z"),
            provider: "GOOGLE",
            sourceType: "OFFICIAL_PROVIDER",
          },
        },
      ]),
      routes: createFixtureRoutingAdapter({
        confidence: "ESTIMATED",
        distanceMeters: 590_000,
        durationSeconds: 27_000,
        live: true,
        source: {
          isOfficial: true,
          observedAt: new Date("2026-08-20T12:00:00.000Z"),
          provider: "GOOGLE_ROUTES",
          sourceType: "OFFICIAL_PROVIDER",
        },
      }),
      workspace,
    });
    const listed = await searching.listSmartStops({
      needs: ["COFFEE"],
      travelLegId: created.travelLegId,
      tripId: trip.id,
      user: ana,
    });
    expect(listed.candidates.map((candidate) => candidate.name)).toEqual(["Café da Serra"]);
    const before = await searching.getJourney({ tripId: trip.id, user: ana });
    const preview = await searching.previewSmartStop({
      candidateId: listed.candidates[0]!.id,
      travelLegId: created.travelLegId,
      tripId: trip.id,
      user: ana,
    });
    expect(preview.journey.planVersion).toBe(before.planVersion);
    const accepted = await searching.acceptSmartStop({
      candidateId: listed.candidates[0]!.id,
      travelLegId: created.travelLegId,
      tripId: trip.id,
      user: ana,
    });
    expect(accepted.planVersion).toBe(before.planVersion + 1);
    expect(accepted.stops.some((stop) => stop.title === "Café da Serra")).toBe(true);
    await expect(
      searching.acceptSmartStop({
        candidateId: "client-invented-stop",
        travelLegId: created.travelLegId,
        tripId: trip.id,
        user: ana,
      }),
    ).rejects.toThrow("no longer available");
  });
});

describe("query shape for core reads", () => {
  it("loads many placed stops without per-place workspace lookups", async () => {
    const workspace = new MemoryTripWorkspace();
    const { commands: trips } = commands(workspace);
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "EUR", name: "Rome" },
      user: ana,
    });
    const { day } = await trips.createDay({ title: "Day 1", tripId: trip.id, user: ana });
    for (const index of [1, 2, 3, 4, 5]) {
      await trips.createItem({
        dayId: day.id,
        placeCandidate: {
          confidence: "TRUSTED_SOURCE",
          externalId: `place-${index}`,
          latitude: 41.89,
          longitude: 12.49,
          name: `Stop ${index}`,
          provider: "GOOGLE",
          source: {
            observedAt: new Date("2026-08-20T12:00:00.000Z"),
            provider: "GOOGLE",
            sourceType: "OFFICIAL_PROVIDER",
          },
        },
        title: `Stop ${index}`,
        tripId: trip.id,
        type: "PLACE",
        user: ana,
      });
    }

    let findPlace = 0;
    let listPlaces = 0;
    const originalFind = workspace.findPlace.bind(workspace);
    const originalList = workspace.listPlaces.bind(workspace);
    workspace.findPlace = async (id) => {
      findPlace += 1;
      return originalFind(id);
    };
    workspace.listPlaces = async (ids) => {
      listPlaces += 1;
      return originalList(ids);
    };

    const loaded = await trips.getTrip({ tripId: trip.id, user: ana });
    expect(loaded.places).toHaveLength(5);
    expect(findPlace).toBe(0);
    expect(listPlaces).toBe(1);
  });

  it("lists many trips without per-trip destination or participant queries", async () => {
    const workspace = new MemoryTripWorkspace();
    const { commands: trips } = commands(workspace);
    for (const index of [1, 2, 3, 4, 5, 6, 7, 8]) {
      await trips.createPrivateTrip({
        draft: { defaultCurrency: "USD", destination: `City ${index}`, name: `Trip ${index}` },
        user: ana,
      });
    }

    let listDestinations = 0;
    let listParticipants = 0;
    let listDestinationsByTripIds = 0;
    let listParticipantsByTripIds = 0;
    const originalDestinations = workspace.listDestinations.bind(workspace);
    const originalParticipants = workspace.listParticipants.bind(workspace);
    const originalDestinationsByIds = workspace.listDestinationsByTripIds.bind(workspace);
    const originalParticipantsByIds = workspace.listParticipantsByTripIds.bind(workspace);
    workspace.listDestinations = async (tripId) => {
      listDestinations += 1;
      return originalDestinations(tripId);
    };
    workspace.listParticipants = async (tripId) => {
      listParticipants += 1;
      return originalParticipants(tripId);
    };
    workspace.listDestinationsByTripIds = async (tripIds) => {
      listDestinationsByTripIds += 1;
      return originalDestinationsByIds(tripIds);
    };
    workspace.listParticipantsByTripIds = async (tripIds) => {
      listParticipantsByTripIds += 1;
      return originalParticipantsByIds(tripIds);
    };

    const listed = await trips.listTrips({ user: ana });
    expect(listed).toHaveLength(8);
    expect(listDestinations).toBe(0);
    expect(listParticipants).toBe(0);
    expect(listDestinationsByTripIds).toBe(1);
    expect(listParticipantsByTripIds).toBe(1);
  });

  it("reads a saved trip inside the directional local p95 budget", async () => {
    const { commands: trips } = commands();
    const trip = await trips.createPrivateTrip({
      draft: { defaultCurrency: "USD", name: "Lisbon" },
      user: ana,
    });
    const samples: number[] = [];
    for (let index = 0; index < 20; index += 1) {
      const started = performance.now();
      await trips.getTrip({ tripId: trip.id, user: ana });
      samples.push(performance.now() - started);
    }
    samples.sort((left, right) => left - right);
    expect(samples[18]).toBeLessThan(150);
  });
});
