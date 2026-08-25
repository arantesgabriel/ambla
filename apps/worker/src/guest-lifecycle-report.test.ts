import { describe, expect, it, vi } from "vitest";
import {
  GUEST_LIFECYCLE_REPORT_CRON,
  GUEST_LIFECYCLE_REPORT_QUEUE,
  registerGuestLifecycleReportWorker,
} from "@ambla/database";

describe("guest lifecycle report scheduler", () => {
  it("registers a daily report-only handler with one concurrency", async () => {
    let handler: (() => Promise<void>) | undefined;
    const boss = {
      createQueue: vi.fn(async () => undefined),
      schedule: vi.fn(async () => undefined),
      work: vi.fn(async (_queue, _options, registered) => {
        handler = registered;
        return "worker-1";
      }),
    } as unknown as Parameters<typeof registerGuestLifecycleReportWorker>[0];
    const report = vi.fn(async () => ({ candidates: 2, mutated: false as const }));

    await registerGuestLifecycleReportWorker(boss, report);
    await handler?.();

    expect(boss.createQueue).toHaveBeenCalledWith(
      GUEST_LIFECYCLE_REPORT_QUEUE,
      expect.objectContaining({ retryLimit: 3 }),
    );
    expect(boss.schedule).toHaveBeenCalledWith(
      GUEST_LIFECYCLE_REPORT_QUEUE,
      GUEST_LIFECYCLE_REPORT_CRON,
      {},
    );
    expect(boss.work).toHaveBeenCalledWith(
      GUEST_LIFECYCLE_REPORT_QUEUE,
      { localConcurrency: 1 },
      expect.any(Function),
    );
    expect(report).toHaveBeenCalledOnce();
  });
});
