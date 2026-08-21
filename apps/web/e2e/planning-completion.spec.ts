import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const trip = {
  administrativeState: "OPEN",
  defaultCurrency: "EUR",
  destinationName: "Lisbon",
  id: "trip-1",
  name: "Lisbon together",
  phase: "PLANNING",
  revision: 6,
  travelerCount: 1,
};

const overview = {
  costLines: [{ amount: "120.00", currency: "EUR", label: "Hotel · Confirmed" }],
  ideaCount: 1,
  inboxOpenCount: 1,
  nextAction: {
    detail: "Review the capture before it becomes part of the trip.",
    href: "/trips/trip-1/inbox",
    label: "Review inbox",
  },
  participantNames: ["Ana"],
  signals: [
    {
      detail: "One capture is waiting for review.",
      href: "/trips/trip-1/inbox",
      kind: "inbox",
    },
  ],
  tripId: "trip-1",
  tripName: "Lisbon together",
};

const detail = {
  days: [{ id: "day-1", ordinal: 1, title: "Arrival" }],
  destinations: [{ id: "dest-1", name: "Lisbon", order: 1 }],
  items: [
    {
      dayId: "day-1",
      durationMinutes: 90,
      id: "free-1",
      position: 0,
      status: "PLANNED",
      title: "Free afternoon",
      type: "FREE_TIME",
    },
  ],
  overview,
  phase: "PLANNING",
  revision: 6,
  timeline: {
    rows: [
      { id: "day-1", kind: "day", ordinal: 1, title: "Arrival" },
      {
        dayId: "day-1",
        durationMinutes: 90,
        id: "free-1",
        kind: "item",
        position: 0,
        status: "PLANNED",
        title: "Free afternoon",
        type: "FREE_TIME",
      },
    ],
  },
  travelLegs: [],
  trip,
};

test("main destinations stay useful and Overview does not treat Free Time as incomplete", async ({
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
  await page.route("**/v1/trips/trip-1/ideas", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        body: JSON.stringify({
          item: { id: "idea-2", status: "IDEA", title: "Miradouro", type: "CUSTOM" },
          revision: 7,
        }),
        contentType: "application/json",
      });
      return;
    }
    await route.fulfill({
      body: JSON.stringify({
        ideas: [{ id: "idea-1", status: "IDEA", title: "LX Factory", type: "PLACE" }],
        revision: 6,
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/inbox**", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        body: JSON.stringify({
          candidate: { kind: "PLACE", title: "Hotel Roma" },
          contentType: "URL",
          createdAt: "2026-08-20T12:00:00.000Z",
          id: "inbox-2",
          rawContent: "https://example.com/hotel",
          sourceUrl: "https://example.com/hotel",
          status: "RECOGNIZED",
        }),
        contentType: "application/json",
      });
      return;
    }
    await route.fulfill({
      body: JSON.stringify({
        entries: [
          {
            candidate: { extractionFailed: true, kind: "PLACE", title: "example.com" },
            contentType: "URL",
            createdAt: "2026-08-20T12:00:00.000Z",
            id: "inbox-1",
            rawContent: "https://example.com/hotel",
            sourceUrl: "https://example.com/hotel",
            status: "RECOGNIZED",
          },
        ],
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-1/bookings", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        bookings: [
          {
            components: [],
            id: "booking-1",
            provider: "Hotel",
            status: "CONFIRMED",
            totalPrice: { amount: "120.00", currency: "EUR" },
            type: "LODGING",
          },
        ],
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

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/trips/trip-1");
  await expect(page.getByRole("heading", { name: "Lisbon together" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Review inbox" })).toBeVisible();
  await expect(page.getByText(/incomplete/i)).toHaveCount(0);

  await page.goto("/trips/trip-1/ideas");
  await expect(page.getByRole("heading", { name: "Ideas" })).toBeVisible();
  await expect(page.getByText("LX Factory")).toBeVisible();
  await expect(page.getByLabel("Idea title")).toBeVisible();

  await page.goto("/trips/trip-1/inbox");
  await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
  await expect(page.getByText("https://example.com/hotel")).toBeVisible();
  await expect(page.getByRole("button", { name: "Paste link" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept as idea" })).toBeVisible();

  await page.goto("/trips/trip-1/bookings");
  await expect(page.getByRole("heading", { name: "Bookings" })).toBeVisible();
  await expect(page.getByText("Booking confirmed")).toBeVisible();

  await page.goto("/trips/trip-1/itinerary?day=day-1");
  await expect(page.getByRole("navigation", { name: "Trip navigation" })).toBeVisible();
  await page.getByRole("link", { name: "Overview" }).click();
  await expect(page.getByRole("link", { name: "Itinerary" })).toHaveAttribute(
    "href",
    /\/trips\/trip-1\/itinerary\?day=day-1/,
  );
  await page.getByRole("link", { name: "Itinerary" }).click();
  await expect(page).toHaveURL(/day=day-1/);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});
