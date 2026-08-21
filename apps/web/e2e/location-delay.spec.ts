import { expect, test } from "@playwright/test";

const today = {
  civilDate: "2026-08-20",
  clockTime: "11:15",
  now: {
    askAmblaHref: "/trips/trip-1/itinerary",
    kind: "item",
    status: "PLANNED",
    timeLabel: "10:00–12:00",
    title: "Colosseum",
  },
  next: {
    itemId: "item-dinner",
    timeLabel: "19:30",
    title: "Roscioli",
    whenLabel: "Dinner · 19:30",
  },
  phase: "ACTIVE",
  providersAvailable: { ambla: false, location: false, maps: false },
  restOfDay: [],
  timeZone: "Europe/Rome",
  tripId: "trip-1",
  tripName: "Rome",
};

test("denying location leaves Today usable and a delay creates a preview", async ({ page }) => {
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
      body: JSON.stringify(today),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/today/delay", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        diff: {
          changed: ["Move Roscioli later by 40 min."],
          impact: "Keeps the official plan readable after a delay.",
          kept: ["Colosseum"],
          why: [],
        },
        proposal: {
          changeSet: { summary: "Shift later plans after a 40 min delay." },
          id: "proposal-1",
          status: "PRESENTED",
        },
        revision: 4,
      }),
      contentType: "application/json",
      status: 201,
    });
  });

  await page.goto("/trips/trip-1/today");
  await expect(page.getByRole("heading", { name: "Colosseum" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Use your current location?" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("heading", { name: "Colosseum" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Use your current location?" })).toHaveCount(0);
  await page.getByRole("button", { name: "I’m running late" }).click();
  await page.getByLabel("Minutes late").fill("40");
  await page.getByRole("button", { name: "Preview change" }).click();
  await expect(
    page.getByRole("heading", { name: "Shift later plans after a 40 min delay." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Dismiss" })).toBeVisible();
});
