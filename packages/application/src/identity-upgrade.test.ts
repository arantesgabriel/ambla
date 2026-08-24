import { describe, expect, it, vi } from "vitest";

import { createIdentityUpgrade, type IdentityUpgradePort } from "./identity-upgrade.js";

describe("IdentityUpgrade", () => {
  it("publishes invalidations only after the identity-wide commit succeeds", async () => {
    const committed = vi.fn();
    const result = {
      guestIdentityId: "guest-1",
      outcome: "upgraded" as const,
      participants: [
        { participantId: "participant-1", revision: 4, tripId: "trip-1" },
        { participantId: "participant-2", revision: 7, tripId: "trip-2" },
      ],
      upgradedAt: new Date("2026-08-24T12:00:00.000Z"),
      userId: "user-1",
    };
    const port: IdentityUpgradePort = { upgrade: vi.fn().mockResolvedValue(result) };
    const upgrade = createIdentityUpgrade({ onCommitted: committed, port });

    await expect(
      upgrade({
        guestIdentityId: "guest-1",
        guestSessionId: "session-1",
        idempotencyKey: "callback-1",
        userId: "user-1",
      }),
    ).resolves.toEqual(result);

    expect(committed).toHaveBeenCalledTimes(2);
    expect(committed).toHaveBeenNthCalledWith(1, { revision: 4, tripId: "trip-1" });
    expect(committed).toHaveBeenNthCalledWith(2, { revision: 7, tripId: "trip-2" });
  });

  it("does not publish invalidations when the transaction rolls back", async () => {
    const committed = vi.fn();
    const port: IdentityUpgradePort = {
      upgrade: vi.fn().mockRejectedValue(new Error("rolled back")),
    };
    const upgrade = createIdentityUpgrade({ onCommitted: committed, port });

    await expect(
      upgrade({
        guestIdentityId: "guest-1",
        guestSessionId: "session-1",
        idempotencyKey: "callback-1",
        userId: "user-1",
      }),
    ).rejects.toThrow("rolled back");
    expect(committed).not.toHaveBeenCalled();
  });

  it("does not duplicate post-commit invalidations for a stable replay", async () => {
    const committed = vi.fn();
    const port: IdentityUpgradePort = {
      upgrade: vi.fn().mockResolvedValue({
        guestIdentityId: "guest-1",
        outcome: "already-upgraded",
        participants: [{ participantId: "participant-1", revision: 4, tripId: "trip-1" }],
        upgradedAt: new Date("2026-08-24T12:00:00.000Z"),
        userId: "user-1",
      }),
    };

    await createIdentityUpgrade({ onCommitted: committed, port })({
      guestIdentityId: "guest-1",
      guestSessionId: "session-1",
      idempotencyKey: "callback-retry",
      userId: "user-1",
    });

    expect(committed).not.toHaveBeenCalled();
  });

  it("keeps the committed result successful when optional telemetry fails", async () => {
    const result = {
      guestIdentityId: "guest-1",
      outcome: "upgraded" as const,
      participants: [{ participantId: "participant-1", revision: 4, tripId: "trip-1" }],
      upgradedAt: new Date("2026-08-24T12:00:00.000Z"),
      userId: "user-1",
    };
    const upgrade = createIdentityUpgrade({
      onCommitted: () => {
        throw new Error("telemetry unavailable");
      },
      port: { upgrade: vi.fn().mockResolvedValue(result) },
    });

    await expect(
      upgrade({
        guestIdentityId: "guest-1",
        guestSessionId: "session-1",
        idempotencyKey: "callback-1",
        userId: "user-1",
      }),
    ).resolves.toEqual(result);
  });
});
