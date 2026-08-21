import { expect, test } from "@playwright/test";

import {
  expectNoHorizontalOverflow,
  expectNoSeriousAxeViolations,
  stubAnonymousSession,
  stubSignedInSession,
} from "./a11y";

const today = {
  civilDate: "2026-08-20",
  clockTime: "11:15",
  importantChange: {
    detail: "2 later plans may be affected.",
    href: "/trips/trip-1/itinerary",
    title: "Your train is delayed by 45 min.",
  },
  next: {
    bookingHref: "/trips/trip-1/bookings",
    bookingLabel: "Booking confirmed",
    directions: {
      appleMapsUrl: "https://maps.apple.com/?daddr=Roscioli",
      googleMapsUrl: "https://www.google.com/maps/dir/?api=1&destination=Roscioli",
    },
    itemId: "item-dinner",
    leaveAroundLabel: "Leave around 19:00",
    timeLabel: "19:30",
    title: "Roscioli",
    travelLabel: "~22 min travel",
    whenLabel: "Dinner · 19:30",
  },
  now: {
    askAmblaHref: "/trips/trip-1/itinerary",
    detailsHref: "/trips/trip-1/itinerary?item=item-now",
    directions: {
      appleMapsUrl: "https://maps.apple.com/?daddr=Colosseum",
      googleMapsUrl: "https://www.google.com/maps/dir/?api=1&destination=Colosseum",
    },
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
};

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

test("public entry, create trip and join stay usable at 320px, 200% zoom, reduced motion, and axe", async ({
  page,
}) => {
  await stubAnonymousSession(page);
  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.setViewportSize({ height: 900, width: 320 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Where do you want to go next?" })).toBeVisible();
  await expectNoHorizontalOverflow(page, 320);
  await expectNoSeriousAxeViolations(page);

  await page.setViewportSize({ height: 900, width: 640 });
  await page.goto("/");
  await expectNoHorizontalOverflow(page, 640);

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/trips/new");
  await expect(page.getByLabel("Trip name")).toBeVisible();
  await page.getByLabel("Trip name").press("Tab");
  await expectNoSeriousAxeViolations(page);

  await page.goto("/join?code=LISBON");
  await expect(page.getByRole("heading", { name: "Join this trip" })).toBeVisible();
  await expectNoSeriousAxeViolations(page);
});

test("Today stays usable with Directions and axe on the browser matrix", async ({ page }) => {
  await stubSignedInSession(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/v1/trips/trip-1/today", async (route) => {
    await route.fulfill({ body: JSON.stringify(today), contentType: "application/json" });
  });

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/trips/trip-1/today");
  await expect(page.getByRole("heading", { name: "Colosseum" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Directions" }).first()).toBeVisible();
  await expectNoSeriousAxeViolations(page);
});

test("Road Journey stays usable with axe on the browser matrix", async ({ page }) => {
  await stubSignedInSession(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/v1/trips/trip-1/journey", async (route) => {
    await route.fulfill({ body: JSON.stringify(journey), contentType: "application/json" });
  });

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/trips/trip-1/journey");
  await expect(page.getByRole("heading", { name: "Pick up Ana" })).toBeVisible();
  await expect(page.getByText(/7h30 driving/)).toBeVisible();
  await expectNoSeriousAxeViolations(page);
});
