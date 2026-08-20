import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("owner creates a trip, reopens it, and plans Free Time from the timeline", async ({
  page,
}) => {
  const trip = {
    administrativeState: "OPEN",
    defaultCurrency: "USD",
    destinationName: "Lisbon",
    id: "trip-1",
    name: "Lisbon together",
    phase: "PLANNING",
    revision: 1,
    travelerCount: 1,
  };
  const detail = {
    days: [{ id: "day-1", ordinal: 1, title: "Day 1" }],
    destinations: [{ id: "dest-1", name: "Lisbon", order: 1 }],
    items: [
      {
        dayId: "day-1",
        durationMinutes: 90,
        id: "item-1",
        position: 0,
        status: "PLANNED",
        title: "Free afternoon",
        type: "FREE_TIME",
      },
    ],
    phase: "PLANNING",
    revision: 2,
    timeline: {
      rows: [
        { id: "day-1", kind: "day", ordinal: 1, title: "Day 1" },
        {
          dayId: "day-1",
          durationMinutes: 90,
          id: "item-1",
          kind: "item",
          position: 0,
          status: "PLANNED",
          title: "Free afternoon",
          type: "FREE_TIME",
        },
      ],
    },
    trip,
  };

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
  await page.route("**/v1/trips", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        body: JSON.stringify(trip),
        contentType: "application/json",
        status: 201,
      });
      return;
    }
    await route.fulfill({
      body: JSON.stringify({ trips: [trip] }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1", async (route) => {
    await route.fulfill({ body: JSON.stringify(detail), contentType: "application/json" });
  });
  await page.route("**/v1/home", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ context: "planning", trip }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/items", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ item: detail.items[0], revision: 2 }),
      contentType: "application/json",
      status: 201,
    });
  });

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/trips/new");
  await page.getByLabel("Trip name").fill("Lisbon together");
  await page.getByRole("button", { name: "Save trip" }).click();
  await expect(page).toHaveURL(/\/trips\/trip-1\/itinerary/);

  await page.goto("/trips");
  await page.getByRole("link", { name: "Lisbon together" }).click();
  await expect(page.getByRole("heading", { name: "Lisbon together" })).toBeVisible();

  await page.goto("/trips/trip-1/itinerary?day=day-1&item=item-1");
  await expect(page.getByRole("list", { name: "Trip timeline" })).toBeVisible();
  await expect(page.getByRole("button", { name: /free afternoon/i })).toBeVisible();
  await expect(page.getByRole("button", { name: "Move up" })).toBeVisible();
  await expect(page.getByLabel(/password/i)).toHaveCount(0);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});
