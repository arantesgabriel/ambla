import { expect, test } from "@playwright/test";

test("weather is omitted and fuel stays Price unavailable when enrichment fails", async ({
  page,
}) => {
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        createdAt: "2026-08-20T12:00:00.000Z",
        displayName: "Ana",
        id: "user-1",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/auth/methods", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ google: false, magicLink: true, password: false }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/today", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        civilDate: "2026-08-20",
        clockTime: "11:15",
        now: {
          askAmblaHref: "/trips/trip-1/itinerary",
          kind: "item",
          status: "PLANNED",
          timeLabel: "10:00–12:00",
          title: "Colosseum",
        },
        phase: "ACTIVE",
        providersAvailable: { ambla: false, location: false, maps: false },
        restOfDay: [],
        timeZone: "Europe/Rome",
        tripId: "trip-1",
        tripName: "Rome",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/journey", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        activePlanId: "plan-1",
        arrivalLabel: "Arrive ~15:00",
        degraded: true,
        destinationTitle: "São Paulo",
        drivingTimeLabel: "~7h30 driving",
        fuel: { available: false, label: "Price unavailable" },
        journeyTimeLabel: "~9h journey",
        originTitle: "Uberlândia",
        planVersion: 1,
        profile: {
          detourTolerance: "MODERATE",
          interestingStopsPreference: "OCCASIONAL",
          nightDrivingPreference: "AVOID",
          stopPreference: "BALANCED",
          travelLegId: "leg-1",
          vehicleContext: { energyType: "UNKNOWN" },
        },
        providersAvailable: { routes: false },
        state: "ACTIVE",
        stops: [
          { id: "1", position: 0, purposes: ["CUSTOM"], state: "PLANNED", title: "Uberlândia" },
        ],
        travelLegId: "leg-1",
        tripId: "trip-1",
      }),
      contentType: "application/json",
    });
  });

  await page.goto("/trips/trip-1/today");
  await expect(page.getByRole("heading", { name: "Colosseum" })).toBeVisible();
  await expect(page.getByText(/weather/i)).toHaveCount(0);

  await page.goto("/trips/trip-1/journey");
  await expect(page.getByText("Price unavailable")).toBeVisible();
  await expect(
    page.getByText("Live routing is unavailable. Your current plan is still readable."),
  ).toBeVisible();
  await expect(page.getByText("~7h30 driving")).toBeVisible();
});
