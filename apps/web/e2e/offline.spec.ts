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
  phase: "ACTIVE",
  providersAvailable: { ambla: false, location: false, maps: false },
  restOfDay: [],
  timeZone: "Europe/Rome",
  tripId: "trip-1",
  tripName: "Rome",
};

test("cached Today remains readable offline and live facts are labeled stale", async ({ page }) => {
  let todayOnline = true;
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
    if (!todayOnline) {
      await route.abort("internetdisconnected");
      return;
    }
    await route.fulfill({
      body: JSON.stringify(today),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/items", async (route) => {
    await route.fulfill({ status: 500, body: "{}" });
  });

  await page.goto("/trips/trip-1/today");
  await expect(page.getByRole("heading", { name: "Colosseum" })).toBeVisible();
  todayOnline = false;
  await page.reload();
  await expect(page.getByRole("heading", { name: "Colosseum" })).toBeVisible();
  await expect(page.getByText(/saved trip information is still available/i)).toBeVisible();
  await expect(page.getByText(/live information may be unavailable/i)).toBeVisible();
});

test("a later user cannot read another traveler's cached trip", async ({ page }) => {
  let userId = "user-1";
  let todayOnline = true;
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        createdAt: "2026-08-20T12:00:00.000Z",
        displayName: userId === "user-1" ? "Ana" : "Leo",
        id: userId,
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
    if (!todayOnline) {
      await route.abort("internetdisconnected");
      return;
    }
    await route.fulfill({
      body: JSON.stringify(today),
      contentType: "application/json",
    });
  });

  await page.goto("/trips/trip-1/today");
  await expect(page.getByRole("heading", { name: "Colosseum" })).toBeVisible();
  userId = "user-2";
  todayOnline = false;
  await page.reload();
  await expect(page.getByRole("heading", { name: "Colosseum" })).toHaveCount(0);
  await expect(page.getByText(/Loading today/i)).toBeVisible();
});

test("logout followed by network loss cannot reveal the previous trip snapshot", async ({
  page,
}) => {
  let authenticated = true;
  let todayOnline = true;
  await page.route("**/v1/me", async (route) => {
    if (!authenticated) {
      await route.fulfill({ body: JSON.stringify({ detail: "Unauthenticated" }), status: 401 });
      return;
    }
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
    if (!todayOnline) {
      await route.abort("internetdisconnected");
      return;
    }
    await route.fulfill({ body: JSON.stringify(today), contentType: "application/json" });
  });

  await page.goto("/trips/trip-1/today");
  await expect(page.getByRole("heading", { name: "Colosseum" })).toBeVisible();

  authenticated = false;
  todayOnline = false;
  await page.reload();

  await expect(page.getByRole("heading", { name: "Colosseum" })).toHaveCount(0);
  await expect(page.getByText(/Loading today/i)).toBeVisible();
  const privateKeys = await page.evaluate(() =>
    Object.keys(localStorage).filter((key) => key.startsWith("ambla.critical.")),
  );
  expect(privateKeys).toEqual([]);
});
