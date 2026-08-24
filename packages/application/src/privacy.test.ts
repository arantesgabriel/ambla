import { describe, expect, it } from "vitest";

import {
  PROCESSING_INVENTORY,
  type PrivacyRequest,
  type User,
  schedulePersonalDataPurge,
} from "@ambla/domain";

import { UnauthenticatedError } from "./errors.js";
import type { UserRepository } from "./identity.js";
import { createPrivacyCommands, type PrivacyRequestRepository } from "./privacy.js";

class MemoryUsers implements UserRepository {
  public constructor(private readonly records: User[] = []) {}

  public async findByAuthUserId(authUserId: string): Promise<User | undefined> {
    return this.records.find((user) => user.authUserId === authUserId);
  }

  public async findById(id: string): Promise<User | undefined> {
    return this.records.find((user) => user.id === id);
  }

  public async establish(user: User): Promise<User> {
    const existing = this.records.find((record) => record.authUserId === user.authUserId);
    if (existing) {
      return existing;
    }
    this.records.push(user);
    return user;
  }

  public async saveProfile(user: User): Promise<User> {
    const index = this.records.findIndex((record) => record.id === user.id);
    if (index >= 0) {
      this.records[index] = user;
    } else {
      this.records.push(user);
    }
    return user;
  }
}

class MemoryPrivacyRequests implements PrivacyRequestRepository {
  public readonly records: PrivacyRequest[] = [];

  public async listByUser(userId: string): Promise<PrivacyRequest[]> {
    return this.records.filter((record) => record.userId === userId);
  }

  public async listDueDeletions(now: Date): Promise<PrivacyRequest[]> {
    return this.records.filter(
      (record) =>
        record.kind === "DELETION" &&
        record.status === "ACCEPTED" &&
        record.purgeDueAt !== undefined &&
        now >= record.purgeDueAt,
    );
  }

  public async save(request: PrivacyRequest): Promise<PrivacyRequest> {
    const index = this.records.findIndex((record) => record.id === request.id);
    if (index >= 0) {
      this.records[index] = request;
    } else {
      this.records.push(request);
    }
    return request;
  }
}

const ana: User = {
  authUserId: "auth-ana",
  createdAt: new Date("2026-08-21T12:00:00.000Z"),
  displayName: "Ana Costa",
  id: "user-ana",
  locale: "pt-BR",
};

describe("privacy rights commands", () => {
  it("exports inventory, account, and trip summaries without secrets", async () => {
    const users = new MemoryUsers([ana]);
    const privacy = createPrivacyCommands({
      clock: { now: () => ana.createdAt },
      listTrips: async () => [
        {
          id: "trip-1",
          name: "Lisbon together",
          destinationName: "Lisbon",
        },
      ],
      requests: new MemoryPrivacyRequests(),
      users,
    });

    const exported = await privacy.exportMyData(ana);
    expect(exported.inventory).toEqual(PROCESSING_INVENTORY);
    expect(exported.user).toMatchObject({
      displayName: "Ana Costa",
      id: "user-ana",
    });
    expect(exported.user).not.toHaveProperty("email");
    expect(exported.trips).toEqual([
      { destinationName: "Lisbon", id: "trip-1", name: "Lisbon together" },
    ]);
    expect(JSON.stringify(exported)).not.toMatch(/shareToken|session_token|password/i);
  });

  it("corrects the display name and records a completed correction request", async () => {
    const users = new MemoryUsers([ana]);
    const requests = new MemoryPrivacyRequests();
    const privacy = createPrivacyCommands({
      clock: { now: () => ana.createdAt },
      listTrips: async () => [],
      requests,
      users,
    });

    const updated = await privacy.correctMyProfile(ana, "Ana C.");
    expect(updated.displayName).toBe("Ana C.");
    expect(requests.records[0]).toMatchObject({ kind: "CORRECTION", status: "COMPLETED" });
  });

  it("records deletion purge timing and refuses to purge early", async () => {
    const users = new MemoryUsers([ana]);
    const requests = new MemoryPrivacyRequests();
    const revoked: string[] = [];
    const privacy = createPrivacyCommands({
      clock: { now: () => ana.createdAt },
      listTrips: async () => [],
      requests,
      revokeSessions: async (authUserId) => {
        revoked.push(authUserId);
      },
      users,
    });

    const deletion = await privacy.requestDeletion(ana);
    expect(deletion.purgeDueAt).toEqual(schedulePersonalDataPurge(ana.createdAt));
    expect(deletion.status).toBe("ACCEPTED");

    await expect(privacy.completeDuePurges(ana.createdAt)).resolves.toEqual([]);
    expect(revoked).toEqual([]);

    const purged = await privacy.completeDuePurges(schedulePersonalDataPurge(ana.createdAt));
    expect(purged).toHaveLength(1);
    expect(purged[0]?.displayName).toBe("Deleted traveler");
    expect(revoked).toEqual(["auth-ana"]);
  });

  it("rejects a purged account from exercising further privacy actions", async () => {
    const users = new MemoryUsers([{ ...ana, purgedAt: ana.createdAt }]);
    const privacy = createPrivacyCommands({
      clock: { now: () => ana.createdAt },
      listTrips: async () => [],
      requests: new MemoryPrivacyRequests(),
      users,
    });

    await expect(privacy.exportMyData(ana)).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it("delegates each due deletion to one atomic primary-data purge", async () => {
    const users = new MemoryUsers([ana]);
    const requests = new MemoryPrivacyRequests();
    const deletion = await requests.save({
      id: "privacy-delete-1",
      kind: "DELETION",
      purgeDueAt: ana.createdAt,
      requestedAt: new Date("2026-07-20T12:00:00.000Z"),
      status: "ACCEPTED",
      userId: ana.id,
    });
    const calls: string[] = [];
    const privacy = createPrivacyCommands({
      completePrimaryDataPurge: async (request, now) => {
        calls.push(`${request.id}:${now.toISOString()}`);
        return {
          kind: "purged",
          user: { ...ana, displayName: "Deleted traveler", purgedAt: now },
        };
      },
      clock: { now: () => ana.createdAt },
      listTrips: async () => [],
      requests,
      users,
    });

    await expect(privacy.completeDuePurges()).resolves.toEqual([
      expect.objectContaining({ displayName: "Deleted traveler" }),
    ]);
    expect(calls).toEqual([`${deletion.id}:${ana.createdAt.toISOString()}`]);
    expect(requests.records[0]?.status).toBe("ACCEPTED");
  });

  it("does not report an already-completed adapter outcome as a new purge", async () => {
    const users = new MemoryUsers();
    const requests = new MemoryPrivacyRequests();
    await requests.save({
      id: "privacy-delete-missing-user",
      kind: "DELETION",
      purgeDueAt: ana.createdAt,
      requestedAt: new Date("2026-07-20T12:00:00.000Z"),
      status: "ACCEPTED",
      userId: "missing-user",
    });
    const privacy = createPrivacyCommands({
      completePrimaryDataPurge: async () => ({ kind: "already-completed" }),
      clock: { now: () => ana.createdAt },
      listTrips: async () => [],
      requests,
      users,
    });

    await expect(privacy.completeDuePurges()).resolves.toEqual([]);
  });
});
