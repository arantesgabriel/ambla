import { describe, expect, it } from "vitest";

import {
  bookingConfirmedButFlexible,
  createBooking,
  createBookingComponent,
  detectBookingMismatch,
} from "./booking.js";
import { createChangeRecord } from "./change-record.js";
import { ForbiddenCollaborationError, InactiveShareError, OwnerInvariantError } from "./errors.js";
import { createFlexibilityProfile, isDimensionOpenToChange } from "./flexibility.js";
import { claimGuestIdentity, createGuestIdentity } from "./guest-identity.js";
import { createGuestSession, guestSessionState, revokeGuestSession } from "./guest-session.js";
import { createMoney } from "./money.js";
import {
  claimParticipant,
  createOwnerParticipant,
  createTripParticipant,
  leaveTrip,
  transferOwnership,
} from "./participant.js";
import { assertCanPerform, canPerform, permissionsFor } from "./policy.js";
import { projectGroupItemPriority, setParticipantItemPriority } from "./priority.js";
import {
  constraintOutranksPreference,
  createParticipantTripProfile,
  createTravelConstraint,
  createTripProfile,
  projectEffectiveTravelContext,
  projectGroupTravelContext,
} from "./profile.js";
import {
  createTripShareLink,
  isActiveShareLink,
  revokeShareLink,
  shareLinkState,
} from "./share-link.js";
import { createTripItem, updateTripItemDetails } from "./trip-item.js";

const now = new Date("2026-08-20T12:00:00.000Z");
const hash = "a".repeat(64);

const owner = createOwnerParticipant({
  displayName: "Ana",
  id: "owner-1",
  joinedAt: now,
  tripId: "trip-1",
  userId: "user-ana",
});

const editor = createTripParticipant({
  accessLevel: "EDIT",
  displayName: "Leo",
  id: "editor-1",
  joinedAt: now,
  tripId: "trip-1",
  userId: "user-leo",
});

const participant = createTripParticipant({
  accessLevel: "PARTICIPATE",
  displayName: "Mia",
  guestIdentityId: "guest-mia",
  id: "guest-1",
  joinedAt: now,
  tripId: "trip-1",
});

const viewer = createTripParticipant({
  accessLevel: "VIEW",
  displayName: "Sam",
  id: "viewer-1",
  joinedAt: now,
  tripId: "trip-1",
  userId: "user-sam",
});

describe("collaboration policy", () => {
  it("returns a consistent matrix for every access level and owner action", () => {
    expect(permissionsFor(viewer)).toEqual(
      expect.objectContaining({
        contributeOwnPriority: false,
        editOfficialPlan: false,
        manageSharing: false,
        read: true,
      }),
    );
    expect(canPerform(participant, "contributeOwnPriority")).toBe(true);
    expect(canPerform(participant, "contributeInbox")).toBe(true);
    expect(canPerform(participant, "editOfficialPlan")).toBe(false);
    expect(canPerform(editor, "editOfficialPlan")).toBe(true);
    expect(canPerform(editor, "manageSharing")).toBe(false);
    expect(canPerform(owner, "manageSharing")).toBe(true);
    expect(canPerform(owner, "administerTrip")).toBe(true);
    expect(() => assertCanPerform(viewer, "editOfficialPlan")).toThrow(ForbiddenCollaborationError);
  });

  it("keeps User, GuestIdentity and TripParticipant distinct through claim", () => {
    const guest = createGuestIdentity({ createdAt: now, displayName: "Mia", id: "guest-mia" });
    expect(participant.userId).toBeUndefined();
    expect(participant.guestIdentityId).toBe(guest.id);
    const claimedIdentity = claimGuestIdentity(guest, "user-mia", now);
    const claimedParticipant = claimParticipant(participant, "user-mia");
    expect(claimedIdentity.claimedByUserId).toBe("user-mia");
    expect(claimedParticipant.id).toBe(participant.id);
    expect(claimedParticipant.userId).toBe("user-mia");
    expect(claimedParticipant.guestIdentityId).toBe("guest-mia");
  });

  it("refuses owner lifecycle commands that would leave zero active owners", () => {
    expect(() => leaveTrip([owner], owner.id, now)).toThrow(OwnerInvariantError);
    const transferred = transferOwnership([owner, editor], editor.id);
    expect(transferred.filter((entry) => entry.isOwner && entry.state === "ACTIVE")).toHaveLength(
      1,
    );
    expect(transferred.find((entry) => entry.id === editor.id)?.isOwner).toBe(true);
    expect(transferred.find((entry) => entry.id === owner.id)?.isOwner).toBe(false);
  });
});

describe("profiles and constraints", () => {
  it("keeps trip and participant preferences separate and shows disagreement", () => {
    const tripProfile = createTripProfile({
      pace: "BALANCED",
      tripId: "trip-1",
      walkingPreference: "MODERATE",
    });
    const ana = createParticipantTripProfile({
      tripParticipantId: owner.id,
      walkingPreference: "HIGH",
    });
    const mia = createParticipantTripProfile({
      tripParticipantId: participant.id,
      walkingPreference: "LOW",
    });
    const group = projectGroupTravelContext({
      constraints: [
        createTravelConstraint({
          id: "c-1",
          scope: "TRIP",
          tripId: "trip-1",
          type: "earliest-start",
          value: "09:00",
        }),
      ],
      participantProfiles: [ana, mia],
      tripProfile,
    });
    expect(group.tripProfile.walkingPreference).toBe("MODERATE");
    expect(group.participantProfiles.map((profile) => profile.walkingPreference)).toEqual([
      "HIGH",
      "LOW",
    ]);
    expect(group.disagreements).toEqual([{ field: "walkingPreference", values: ["HIGH", "LOW"] }]);
    expect(constraintOutranksPreference()).toBe(true);
    expect(projectEffectiveTravelContext(group).hierarchy[1]).toBe("hard-constraint");
  });
});

describe("share and guest session", () => {
  it("treats a share link as join permission, not identity", () => {
    const link = createTripShareLink({
      codeHash: hash,
      createdAt: now,
      createdByParticipantId: owner.id,
      id: "share-1",
      tokenHash: hash,
      tripId: "trip-1",
    });
    expect(link.accessLevel).toBe("PARTICIPATE");
    expect(isActiveShareLink(link, now)).toBe(true);
    expect(shareLinkState(revokeShareLink(link, now), now)).toBe("REVOKED");
    expect(
      shareLinkState(
        createTripShareLink({
          codeHash: hash,
          createdAt: new Date("2026-08-01T12:00:00.000Z"),
          createdByParticipantId: owner.id,
          expiresAt: new Date("2026-08-10T12:00:00.000Z"),
          id: "share-2",
          tokenHash: hash,
          tripId: "trip-1",
        }),
        now,
      ),
    ).toBe("EXPIRED");
  });

  it("revokes and expires guest sessions without mutating identity", () => {
    const session = createGuestSession({
      createdAt: now,
      guestIdentityId: "guest-mia",
      id: "session-1",
      participantId: participant.id,
      tokenHash: hash,
      tripId: "trip-1",
    });
    expect(guestSessionState(session, now)).toBe("ACTIVE");
    expect(guestSessionState(revokeGuestSession(session, now), now)).toBe("REVOKED");
    expect(guestSessionState(session, new Date("2027-01-01T00:00:00.000Z"))).toBe("EXPIRED");
    expect(participant.id).toBe("guest-1");
  });
});

describe("priorities and flexibility", () => {
  it("projects group priority without replacing individual attribution", () => {
    const mustSee = setParticipantItemPriority({
      level: "MUST_SEE",
      tripItemId: "item-1",
      tripParticipantId: owner.id,
    });
    const ifTime = setParticipantItemPriority({
      level: "IF_TIME",
      tripItemId: "item-1",
      tripParticipantId: participant.id,
    });
    const projection = projectGroupItemPriority({
      itemId: "item-1",
      participants: [owner, participant],
      priorities: [mustSee, ifTime],
    });
    expect(projection.attributions).toEqual([
      { displayName: "Ana", level: "MUST_SEE", tripParticipantId: owner.id },
      { displayName: "Mia", level: "IF_TIME", tripParticipantId: participant.id },
    ]);
    expect(projection.disagreement).toBe(true);
  });

  it("round-trips every flexibility dimension and does not treat unspecified as permission", () => {
    const flexibility = createFlexibilityProfile({
      date: "FIXED",
      duration: "FLEXIBLE",
      endTime: "UNSPECIFIED",
      participants: "FIXED",
      place: "FIXED",
      startTime: "FLEXIBLE",
    });
    expect(flexibility).toEqual({
      date: "FIXED",
      duration: "FLEXIBLE",
      endTime: "UNSPECIFIED",
      participants: "FIXED",
      place: "FIXED",
      startTime: "FLEXIBLE",
    });
    expect(isDimensionOpenToChange(flexibility, "endTime")).toBe(false);
    const item = createTripItem({
      assignedParticipantIds: [owner.id],
      createdAt: now,
      createdByParticipantId: owner.id,
      flexibility,
      id: "item-1",
      position: 0,
      scheduledDate: "2026-09-01",
      title: "Colosseum",
      tripId: "trip-1",
      type: "PLACE",
    });
    expect(() => updateTripItemDetails(item, { scheduledDate: "2026-09-02" }, now)).toThrow(
      /date is fixed/,
    );
    expect(() =>
      updateTripItemDetails(item, { assignedParticipantIds: [participant.id] }, now),
    ).toThrow(/participant set is fixed/);
  });
});

describe("bookings", () => {
  it("stores multi-segment bookings without collapsing them into trip items", () => {
    const outbound = createBookingComponent({
      id: "comp-1",
      originPlaceId: "lisbon",
      startLocalDate: "2026-09-01",
      startLocalTime: "08:10",
      timezone: "Europe/Lisbon",
      type: "SEGMENT",
    });
    const inbound = createBookingComponent({
      destinationPlaceId: "lisbon",
      id: "comp-2",
      startLocalDate: "2026-09-08",
      startLocalTime: "19:40",
      timezone: "Europe/Rome",
      tripItemId: "item-1",
      type: "SEGMENT",
    });
    const booking = createBooking({
      components: [outbound, inbound],
      confirmationCode: "ABC123",
      createdAt: now,
      createdByParticipantId: owner.id,
      id: "booking-1",
      status: "CONFIRMED",
      totalPrice: createMoney({ amount: "432.10", currency: "EUR" }),
      tripId: "trip-1",
      type: "FLIGHT",
    });
    expect(booking.components).toHaveLength(2);
    expect(booking.components[0]?.timezone).toBe("Europe/Lisbon");
    expect(booking.components[1]?.timezone).toBe("Europe/Rome");
    expect(booking.totalPrice?.amount).toBe("432.10");
    expect(
      bookingConfirmedButFlexible(
        booking,
        createFlexibilityProfile({ date: "FLEXIBLE", place: "FIXED" }),
      ),
    ).toBe(true);
    expect(
      detectBookingMismatch({
        booking,
        item: { id: "item-1", scheduledDate: "2026-09-08", startTime: "20:00" },
      })?.detail,
    ).toMatch(/reservation itself did not change/);
  });
});

describe("change records", () => {
  it("keeps actor separate from execution source", () => {
    const record = createChangeRecord({
      actorParticipantId: owner.id,
      createdAt: now,
      executionSource: "MANUAL",
      id: "change-1",
      revision: 4,
      summary: "Added Free Time",
      tripId: "trip-1",
    });
    expect(record.actorParticipantId).toBe(owner.id);
    expect(record.executionSource).toBe("MANUAL");
    expect(record.revision).toBe(4);
  });
});

describe("inactive share error", () => {
  it("exists as a distinct collaboration failure", () => {
    expect(new InactiveShareError().name).toBe("InactiveShareError");
  });
});
