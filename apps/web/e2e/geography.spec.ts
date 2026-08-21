import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("place search degrades to manual entry and timeline stays usable without a map", async ({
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
  await page.route("**/v1/trips/trip-1/places/search", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        candidates: [],
        degraded: true,
        detail: "Places search is unavailable. Add the stop by name.",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        days: [{ id: "day-1", ordinal: 1, title: "Day 1" }],
        destinations: [],
        items: [
          {
            dayId: "day-1",
            flexibility: {
              date: "UNSPECIFIED",
              duration: "UNSPECIFIED",
              endTime: "UNSPECIFIED",
              participants: "UNSPECIFIED",
              place: "UNSPECIFIED",
              startTime: "UNSPECIFIED",
            },
            id: "item-1",
            position: 0,
            status: "PLANNED",
            title: "Alfama",
            type: "PLACE",
          },
        ],
        phase: "PLANNING",
        places: [],
        revision: 3,
        timeline: {
          rows: [
            { id: "day-1", kind: "day", ordinal: 1, title: "Day 1" },
            {
              dayId: "day-1",
              id: "item-1",
              kind: "item",
              position: 0,
              status: "PLANNED",
              title: "Alfama",
              type: "PLACE",
            },
            {
              fromItemId: "item-1",
              id: "leg-1",
              kind: "travel",
              provenanceLabel: "Estimated",
              title: "Travel",
              toItemId: "item-2",
              durationLabel: "20 min",
            },
          ],
        },
        travelLegs: [],
        trip: {
          administrativeState: "OPEN",
          defaultCurrency: "EUR",
          id: "trip-1",
          name: "Lisbon together",
          phase: "PLANNING",
          revision: 3,
          travelerCount: 1,
        },
      }),
      contentType: "application/json",
    });
  });

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/trips/trip-1/itinerary?day=day-1&item=item-1");
  await page.getByLabel("Search a place").fill("Alfama");
  await page.getByRole("button", { name: "Search places" }).click();
  await expect(page.getByRole("status")).toContainText(/unavailable/i);
  await expect(page.getByLabel("Item title")).toBeVisible();
  await expect(page.getByRole("list", { name: "Trip timeline" })).toBeVisible();
  await expect(page.getByText("Travel", { exact: true })).toBeVisible();
  await expect(page.getByText(/estimated/i)).toBeVisible();
  await page.getByRole("button", { name: "Open map" }).click();
  await expect(page.getByText(/map is unavailable/i)).toBeVisible();
  await page.getByRole("button", { name: "Close map" }).click();
  await expect(page.getByRole("list", { name: "Trip timeline" })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});
