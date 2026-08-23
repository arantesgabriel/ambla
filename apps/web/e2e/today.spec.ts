import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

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
  restOfDay: [
    {
      bookingConfirmed: false,
      id: "item-walk",
      reduced: false,
      skipped: true,
      status: "SKIPPED",
      timeLabel: "21:30",
      title: "Night walk",
      type: "CUSTOM",
    },
  ],
  timeZone: "Europe/Rome",
  tripId: "trip-1",
  tripName: "Rome",
};

test("Today shows Now, Next, change, Directions and stays usable without Ambla", async ({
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
  await page.route("**/v1/home", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        context: "active",
        trip: {
          administrativeState: "OPEN",
          defaultCurrency: "EUR",
          destinationName: "Rome",
          id: "trip-1",
          name: "Rome",
          phase: "ACTIVE",
          revision: 4,
          travelerCount: 1,
        },
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/today", async (route) => {
    await route.fulfill({
      body: JSON.stringify(today),
      contentType: "application/json",
    });
  });

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/home");
  await expect(page.getByRole("link", { name: "Open Today" })).toBeVisible();
  await page.goto("/trips/trip-1/today");
  await expect(page.getByRole("heading", { name: "Colosseum" })).toBeVisible();
  await expect(page.getByText("10:00–12:00")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Roscioli" })).toBeVisible();
  await expect(page.getByText("Booking confirmed")).toBeVisible();
  await expect(page.getByRole("link", { name: "Directions" }).first()).toHaveAttribute(
    "href",
    "https://www.google.com/maps/dir/?api=1&destination=Colosseum",
  );
  await expect(page.getByText("Your train is delayed by 45 min.")).toBeVisible();
  await expect(page.getByText("Skipped")).toBeVisible();
  await expect(page.getByText(/Ambla is unavailable/)).toBeVisible();
  await expect(page.getByText("COMPLETED")).toHaveCount(0);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});
