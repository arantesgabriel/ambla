import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const journey = {
  activePlanId: "plan-1",
  arrivalLabel: "Arrive ~15:00",
  anchor: { protected: true, timeLabel: "13:00", title: "Pick up Ana" },
  degraded: false,
  destinationTitle: "São Paulo",
  distanceLabel: "590 km",
  drivingTimeLabel: "~7h30 driving",
  journeyTimeLabel: "~9h journey",
  nextStop: { protected: true, timeLabel: "13:00", title: "Pick up Ana" },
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
  providersAvailable: { routes: true },
  state: "ACTIVE",
  stops: [
    { id: "1", position: 0, purposes: ["CUSTOM"], state: "PLANNED", title: "Uberlândia" },
    { id: "2", position: 1, purposes: ["PICKUP"], state: "PLANNED", title: "Pick up Ana" },
    { id: "3", position: 2, purposes: ["CUSTOM"], state: "PLANNED", title: "São Paulo" },
  ],
  travelLegId: "leg-1",
  tripId: "trip-1",
};

test("Road Journey shows distinct timing, a protected anchor, and keeps the plan when Routes fail", async ({
  page,
}) => {
  let current = { ...journey };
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
  await page.route("**/v1/trips/trip-1/journey/leg-1/profile", async (route) => {
    const body = route.request().postDataJSON() as { stopPreference?: string };
    current = {
      ...current,
      profile: { ...current.profile, stopPreference: body.stopPreference ?? "FEW" },
    };
    await route.fulfill({ body: JSON.stringify(current), contentType: "application/json" });
  });
  await page.route("**/v1/trips/trip-1/journey/leg-1/replan", async (route) => {
    current = {
      ...current,
      degraded: true,
      planVersion: 2,
      providersAvailable: { routes: false },
    };
    await route.fulfill({ body: JSON.stringify(current), contentType: "application/json" });
  });
  await page.route("**/v1/trips/trip-1/journey", async (route) => {
    await route.fulfill({ body: JSON.stringify(current), contentType: "application/json" });
  });

  await page.goto("/trips/trip-1/journey");
  await expect(page.getByRole("heading", { name: "Pick up Ana" })).toBeVisible();
  await expect(page.getByText("~7h30 driving")).toBeVisible();
  await expect(page.getByText("~9h journey")).toBeVisible();
  await expect(page.getByText("Arrive ~15:00")).toBeVisible();
  await expect(page.getByText("Fixed time")).toBeVisible();
  await page.getByLabel("Stop style").selectOption("FEW");
  await page.getByRole("button", { name: "Replan journey" }).click();
  await expect(page.getByText("Plan version 2")).toBeVisible();
  await expect(
    page.getByText("Live routing is unavailable. Your current plan is still readable."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show map" }).click();
  await expect(page.getByText(/map is optional/i)).toBeVisible();
  await page.route("**/v1/trips/trip-1/journey/leg-1/stops**", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        body: JSON.stringify({
          candidates: [
            {
              categories: ["COFFEE", "BATHROOM"],
              closed: false,
              detourMinutes: 4,
              explanation: "Coffee 22 min ahead.",
              id: "cafe",
              minutesAhead: 22,
              name: "Café da Serra",
              rating: 4.6,
            },
          ],
          degraded: false,
        }),
        contentType: "application/json",
      });
      return;
    }
    await route.continue();
  });
  await page.route("**/v1/trips/trip-1/journey/leg-1/stops/preview", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        diff: {
          changed: ["Add Café da Serra ~22 min ahead", "+4 min detour"],
          impact: "Café da Serra adds about 4 minutes.",
          kept: ["Protected arrival 13:00"],
          why: ["Coffee 22 min ahead."],
        },
        journey: current,
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/journey/leg-1/stops/accept", async (route) => {
    current = { ...current, planVersion: 3 };
    await route.fulfill({ body: JSON.stringify(current), contentType: "application/json" });
  });
  await page.getByRole("button", { name: "Find stop ahead" }).click();
  await expect(page.getByText("~22 min ahead")).toBeVisible();
  await expect(page.getByText("+4 min detour")).toBeVisible();
  await page.getByRole("button", { name: "Add stop" }).click();
  await expect(page.getByRole("heading", { name: "Add Café da Serra" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm stop" }).click();
  await expect(page.getByText("Plan version 3")).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});

test("traveler can create a Road Journey from reachable itinerary stops", async ({ page }) => {
  let createBody: Record<string, unknown> | undefined;
  await page.route("**/v1/trips/trip-1/journey", async (route) => {
    if (route.request().method() === "POST") {
      createBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        body: JSON.stringify(journey),
        contentType: "application/json",
        status: 201,
      });
      return;
    }
    await route.fulfill({
      body: JSON.stringify({ detail: "No road journey exists." }),
      contentType: "application/problem+json",
      status: 404,
    });
  });
  await page.route("**/v1/trips/trip-1", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        days: [],
        destinations: [],
        items: [
          { id: "origin", position: 0, status: "PLANNED", title: "Uberlândia", type: "PLACE" },
          { id: "destination", position: 1, status: "PLANNED", title: "São Paulo", type: "PLACE" },
        ],
        phase: "PLANNING",
        revision: 8,
        timeline: { rows: [] },
        trip: { id: "trip-1", name: "Road trip" },
      }),
      contentType: "application/json",
    });
  });

  await page.goto("/trips/trip-1/journey");
  await page.getByLabel("Journey origin").selectOption("origin");
  await page.getByLabel("Journey destination").selectOption("destination");
  await page.getByLabel("Planned departure").fill("07:30");
  await page.getByRole("button", { name: "Create Road Journey" }).click();

  await expect
    .poll(() => createBody)
    .toEqual({
      activate: false,
      destinationItemId: "destination",
      originItemId: "origin",
      plannedDeparture: "07:30",
    });
  await expect(page.getByText("~7h30 driving")).toBeVisible();
});
