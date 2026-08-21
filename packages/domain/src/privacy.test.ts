import { describe, expect, it } from "vitest";

import { InvalidTripStateError } from "./errors.js";
import {
  PERSONAL_DATA_PURGE_DAYS,
  PROCESSING_INVENTORY,
  anonymizeUser,
  completePrivacyRequest,
  correctUserDisplayName,
  createPrivacyRequest,
  isPersonalDataPurgeDue,
  schedulePersonalDataPurge,
} from "./privacy.js";
import { establishUser } from "./user.js";

const requestedAt = new Date("2026-08-21T12:00:00.000Z");

function traveler() {
  return establishUser({
    authIdentity: {
      authUserId: "auth-1",
      displayName: "Ana Costa",
      email: "ana@example.com",
      provider: "magic-link",
    },
    createdAt: requestedAt,
    id: "user-1",
  });
}

describe("LGPD processing inventory", () => {
  it("documents purpose, legal basis, and retention for every processing category", () => {
    expect(PROCESSING_INVENTORY.length).toBeGreaterThanOrEqual(6);
    for (const category of PROCESSING_INVENTORY) {
      expect(category.purpose.length).toBeGreaterThan(12);
      expect(category.legalBasis).toMatch(/LGPD Art\. 7/);
      expect(category.retention.length).toBeGreaterThan(8);
    }
    expect(PROCESSING_INVENTORY.some((category) => category.id === "operational-logs")).toBe(true);
    expect(
      PROCESSING_INVENTORY.find((category) => category.id === "operational-logs")?.retention,
    ).toMatch(/30 days/);
    expect(
      PROCESSING_INVENTORY.every((category) => !/generic consent/i.test(category.legalBasis)),
    ).toBe(true);
  });
});

describe("data subject rights", () => {
  it("records deletion with a 30-day primary-data purge deadline", () => {
    const purgeDueAt = schedulePersonalDataPurge(requestedAt);
    const request = createPrivacyRequest({
      id: "privacy-1",
      kind: "DELETION",
      requestedAt,
      userId: "user-1",
    });

    expect(purgeDueAt.toISOString()).toBe("2026-09-20T12:00:00.000Z");
    expect(PERSONAL_DATA_PURGE_DAYS).toBe(30);
    expect(request).toMatchObject({
      kind: "DELETION",
      purgeDueAt,
      status: "ACCEPTED",
      userId: "user-1",
    });
    expect(isPersonalDataPurgeDue(request, requestedAt)).toBe(false);
    expect(isPersonalDataPurgeDue(request, purgeDueAt)).toBe(true);
  });

  it("completes access, correction, and export immediately without scheduling purge", () => {
    const access = completePrivacyRequest(
      createPrivacyRequest({
        id: "privacy-access",
        kind: "ACCESS",
        requestedAt,
        userId: "user-1",
      }),
      requestedAt,
    );
    const exported = completePrivacyRequest(
      createPrivacyRequest({
        id: "privacy-export",
        kind: "EXPORT",
        requestedAt,
        userId: "user-1",
      }),
      requestedAt,
    );
    const correction = completePrivacyRequest(
      createPrivacyRequest({
        id: "privacy-correction",
        kind: "CORRECTION",
        requestedAt,
        userId: "user-1",
      }),
      requestedAt,
    );

    expect(access.status).toBe("COMPLETED");
    expect(exported.status).toBe("COMPLETED");
    expect(correction.status).toBe("COMPLETED");
    expect(access.purgeDueAt).toBeUndefined();
    expect(exported.purgeDueAt).toBeUndefined();
    expect(correction.completedAt).toEqual(requestedAt);
  });

  it("corrects display name and anonymizes only after the purge is due", () => {
    const user = traveler();
    const corrected = correctUserDisplayName(user, "  Ana C.  ");
    expect(corrected.displayName).toBe("Ana C.");
    expect(() => correctUserDisplayName(user, "   ")).toThrow(InvalidTripStateError);

    const request = createPrivacyRequest({
      id: "privacy-delete",
      kind: "DELETION",
      requestedAt,
      userId: user.id,
    });
    expect(() => anonymizeUser(user, requestedAt, request)).toThrow(InvalidTripStateError);

    const purged = anonymizeUser(user, schedulePersonalDataPurge(requestedAt), request);
    expect(purged.displayName).toBe("Deleted traveler");
    expect(purged.purgedAt).toEqual(schedulePersonalDataPurge(requestedAt));
    expect(purged.locale).toBeUndefined();
  });
});
