import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const trip = {
  administrativeState: "OPEN",
  defaultCurrency: "EUR",
  id: "trip-1",
  name: "Rome",
  phase: "PLANNING",
  revision: 4,
  travelerCount: 1,
};

const detail = {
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
      startTime: "15:00",
      status: "PLANNED",
      title: "Trevi",
      type: "PLACE",
    },
  ],
  phase: "PLANNING",
  places: [],
  revision: 4,
  timeline: {
    rows: [
      { id: "day-1", kind: "day", ordinal: 1, title: "Day 1" },
      {
        dayId: "day-1",
        id: "item-1",
        kind: "item",
        position: 0,
        startTime: "15:00",
        status: "PLANNED",
        title: "Trevi",
        type: "PLACE",
      },
    ],
  },
  travelLegs: [],
  trip,
};

test("Ask Ambla degrades without a provider and the timeline stays usable", async ({ page }) => {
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
  await page.route("**/v1/trips/trip-1/proposals", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        proposals: [
          {
            diff: {
              changed: ["Trevi 15:00 → 16:00"],
              impact: "Later fountain visit.",
              kept: [],
              why: ["Keeps the morning booking intact."],
            },
            proposal: {
              changeSet: { impact: "Later", operations: [], summary: "Move Trevi later" },
              id: "proposal-1",
              status: "PRESENTED",
            },
            stale: false,
          },
        ],
        revision: 4,
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/ambla/ask", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        detail: "Ambla is unavailable. Continue planning manually.",
        revision: 4,
        status: "unavailable",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1", async (route) => {
    await route.fulfill({
      body: JSON.stringify(detail),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/ambla/plan", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        understanding: {
          destination: "Lisbon",
          kind: "INTENT",
          questions: [],
          startDate: "2026-09-18",
          understanding: "Long weekend in Lisbon.",
        },
      }),
      contentType: "application/json",
    });
  });

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/trips/new");
  await page
    .getByLabel("Describe the trip")
    .fill("Long weekend in Lisbon 2026-09-18 to 2026-09-21");
  await page.getByRole("button", { name: "Plan with Ambla" }).click();
  await expect(page.getByRole("heading", { name: "Lisbon" })).toBeVisible();

  await page.goto("/trips/trip-1/itinerary");
  await page.getByLabel("Question about this trip").fill("What is still open?");
  await page.getByRole("button", { name: "Ask Ambla" }).click();
  await expect(page.getByText(/continue planning manually/i)).toBeVisible();
  await expect(page.getByRole("list", { name: "Trip timeline" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Move Trevi later" })).toBeVisible();
  await expect(page.getByText("Trevi 15:00 → 16:00")).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Dismiss" })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});
