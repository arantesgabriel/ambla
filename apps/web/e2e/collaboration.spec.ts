import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("registered traveler joins without creating or claiming a Guest identity", async ({
  page,
}) => {
  let claimRequests = 0;
  await page.route("**/v1/join", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        identity: "REGISTERED",
        outcome: "created",
        participantId: "registered-1",
        sessionEstablished: false,
        tripId: "trip-1",
      }),
      contentType: "application/json",
      status: 201,
    });
  });
  await page.route("**/v1/trips/trip-1/travelers**", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        disagreements: [{ field: "walkingPreference", values: ["HIGH", "LOW"] }],
        participants: [
          {
            accessLevel: "EDIT",
            displayName: "Ana",
            id: "owner-1",
            isOwner: true,
            kind: "user",
            state: "ACTIVE",
          },
          {
            accessLevel: "PARTICIPATE",
            displayName: "Mia",
            id: "registered-1",
            isOwner: false,
            kind: "user",
            state: "ACTIVE",
          },
        ],
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        days: [],
        destinations: [],
        items: [],
        phase: "PLANNING",
        revision: 1,
        timeline: { rows: [] },
        trip: {
          administrativeState: "OPEN",
          defaultCurrency: "EUR",
          id: "trip-1",
          name: "Lisbon",
          phase: "PLANNING",
          revision: 1,
          travelerCount: 2,
        },
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/bookings", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        body: JSON.stringify({ bookingId: "booking-1", revision: 4 }),
        contentType: "application/json",
        status: 201,
      });
      return;
    }
    await route.fulfill({
      body: JSON.stringify({
        bookings: [
          {
            components: [{ id: "comp-1", timezone: "Europe/Rome", type: "SEGMENT" }],
            id: "booking-1",
            status: "CONFIRMED",
            type: "FLIGHT",
          },
        ],
        mismatches: [],
        signals: [{ detail: "This confirmed booking still has flexible plan dimensions." }],
      }),
      contentType: "application/json",
    });
  });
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
  await page.route("**/v1/trips/trip-1/claim", async (route) => {
    claimRequests += 1;
    await route.fulfill({
      body: JSON.stringify({ participantId: "guest-1", status: "claimed" }),
      contentType: "application/json",
    });
  });

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/join?code=LISBON12");
  await page.getByLabel("Nickname").fill("Mia");
  await page.getByRole("button", { name: "Join trip" }).click();
  await expect(page).toHaveURL(/\/trips\/trip-1/);

  expect(claimRequests).toBe(0);

  await page.goto("/trips/trip-1/travelers");
  await expect(page.getByRole("heading", { name: "Travelers" })).toBeVisible();
  await expect(page.getByText("Mia")).toBeVisible();
  await expect(page.getByText(/PARTICIPATE · Account/)).toBeVisible();
  await expect(page.getByLabel(/password/i)).toHaveCount(0);

  await page.goto("/trips/trip-1/bookings");
  await expect(page.getByRole("heading", { name: "Bookings" })).toBeVisible();
  await expect(page.getByText("Booking confirmed")).toBeVisible();
  await expect(page.getByText(/flexible plan dimensions/)).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});
