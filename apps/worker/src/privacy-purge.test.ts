import { describe, expect, it, vi } from "vitest";
import {
  PRIVACY_PURGE_CRON,
  PRIVACY_PURGE_QUEUE,
  registerPrivacyPurgeWorker,
} from "@ambla/database";

describe("privacy purge scheduler", () => {
  it("registers one every-minute, single-concurrency purge handler", async () => {
    let handler: (() => Promise<void>) | undefined;
    const boss = {
      createQueue: vi.fn(async () => undefined),
      schedule: vi.fn(async () => undefined),
      work: vi.fn(async (_queue, _options, registered) => {
        handler = registered;
        return "worker-1";
      }),
    } as unknown as Parameters<typeof registerPrivacyPurgeWorker>[0];
    const purge = vi.fn(async () => []);

    await registerPrivacyPurgeWorker(boss, purge);
    await handler?.();

    expect(boss.createQueue).toHaveBeenCalledWith(
      PRIVACY_PURGE_QUEUE,
      expect.objectContaining({ retryLimit: 3 }),
    );
    expect(boss.schedule).toHaveBeenCalledWith(PRIVACY_PURGE_QUEUE, PRIVACY_PURGE_CRON, {});
    expect(boss.work).toHaveBeenCalledWith(
      PRIVACY_PURGE_QUEUE,
      { localConcurrency: 1 },
      expect.any(Function),
    );
    expect(purge).toHaveBeenCalledOnce();
  });
});
