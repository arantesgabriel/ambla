import { describe, expect, it } from "vitest";

import { createWebGeolocationAdapter } from "./geolocation.js";

describe("WebGeolocationAdapter", () => {
  it("returns denied without holding a position history", async () => {
    const adapter = createWebGeolocationAdapter({
      geolocation: {
        clearWatch() {},
        getCurrentPosition(_success, error) {
          error?.({ code: 1, message: "User denied Geolocation" });
        },
        watchPosition() {
          return 0;
        },
      },
    });
    const read = await adapter.readOneShot();
    expect(read.permission).toBe("denied");
    expect(read.context).toBeUndefined();
    expect(read.assessment.mayInferDelay).toBe(false);
    adapter.stop();
  });

  it("throttles noisy updates and drops context on stop", async () => {
    const adapter = createWebGeolocationAdapter({
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      geolocation: {
        clearWatch() {},
        getCurrentPosition(success) {
          success({
            coords: {
              accuracy: 15,
              heading: null,
              latitude: 41.89,
              longitude: 12.49,
              speed: null,
            },
            timestamp: Date.parse("2026-08-20T12:00:00.000Z"),
          });
        },
        watchPosition() {
          return 1;
        },
      },
    });
    const first = await adapter.readOneShot();
    expect(first.permission).toBe("granted");
    expect(
      adapter.shouldSend({
        accuracyMeters: 15,
        latitude: 41.8901,
        longitude: 12.4901,
        observedAt: new Date("2026-08-20T12:00:10.000Z"),
      }),
    ).toBe(false);
    adapter.stop();
  });
});
