import { describe, expect, it, vi } from "vitest";

import { ProviderUnavailableError } from "./errors.js";
import { createGoogleRoutesAdapter } from "./routes.js";

describe("Google Routes adapter", () => {
  it("stores a planning estimate with source metadata and no traffic claim", async () => {
    const fetchJson = vi.fn().mockResolvedValue({
      routes: [
        { distanceMeters: 4200, duration: "720s", polyline: { encodedPolyline: "route-abc" } },
      ],
    });
    const adapter = createGoogleRoutesAdapter({
      apiKey: "test-routes-key-not-for-production",
      clock: { now: () => new Date("2026-08-20T12:00:00.000Z") },
      fetchJson,
    });

    const estimate = await adapter.compute({
      destination: { latitude: 38.697, longitude: -9.206 },
      origin: { latitude: 38.713, longitude: -9.133 },
    });

    expect(fetchJson).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({ routingPreference: "TRAFFIC_UNAWARE" }),
        headers: expect.objectContaining({
          "X-Goog-FieldMask":
            "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline",
        }),
      }),
    );
    expect(estimate).toMatchObject({
      confidence: "ESTIMATED",
      distanceMeters: 4200,
      durationSeconds: 720,
      live: true,
      routeGeometryReference: "route-abc",
      source: { provider: "GOOGLE_ROUTES" },
    });
  });

  it("fails closed when Routes is unconfigured", async () => {
    await expect(
      createGoogleRoutesAdapter({}).compute({
        destination: { latitude: 1, longitude: 1 },
        origin: { latitude: 0, longitude: 0 },
      }),
    ).rejects.toBeInstanceOf(ProviderUnavailableError);
  });
});
