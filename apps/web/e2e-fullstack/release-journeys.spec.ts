import { expect, test, type Page } from "@playwright/test";

const apiBase = `http://127.0.0.1:${process.env.AMBLA_FULLSTACK_API_PORT ?? "3101"}`;

async function signIn(page: Page, email: string) {
  const requested = await page.request.post(`${apiBase}/v1/auth/magic-link`, { data: { email } });
  expect(requested.status()).toBe(200);
  const mailbox = await page.request.get(
    `${apiBase}/v1/dev/mailbox?email=${encodeURIComponent(email)}`,
  );
  expect(mailbox.status()).toBe(200);
  const message = (await mailbox.json()) as { url: string };
  await page.goto(message.url);
  const currentUser = await page.request.get(`${apiBase}/v1/me`);
  expect(currentUser.status()).toBe(200);
  await page.goto("/home");
  const browserCurrentUser = await api<{ id?: string }>(page, "/v1/me");
  expect(browserCurrentUser.status).toBe(200);
  expect(browserCurrentUser.body.id).toBeTruthy();
}

async function api<T>(
  page: Page,
  path: string,
  options: { body?: unknown; headers?: Record<string, string>; method?: string } = {},
) {
  return page.evaluate(
    async ({ apiBase, options, path }) => {
      const response = await fetch(`${apiBase}${path}`, {
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        credentials: "include",
        headers: {
          ...(options.body === undefined ? {} : { "content-type": "application/json" }),
          ...options.headers,
        },
        method: options.method ?? "GET",
      });
      return { body: (await response.json()) as T, status: response.status };
    },
    { apiBase, options, path },
  );
}

async function createTrip(page: Page, name: string) {
  const created = await api<{ id: string; revision: number }>(page, "/v1/trips", {
    body: { defaultCurrency: "EUR", name },
    method: "POST",
  });
  expect(created.status).toBe(201);
  return created.body;
}

async function createDay(page: Page, trip: { id: string; revision: number }, date?: string) {
  const result = await api<{ day: { id: string }; revision: number }>(
    page,
    `/v1/trips/${trip.id}/days`,
    {
      body: { ...(date ? { date } : {}), title: "Day 1" },
      headers: { "if-match": String(trip.revision) },
      method: "POST",
    },
  );
  expect(result.status).toBe(201);
  return result.body;
}

test.describe.serial("Closed Alpha full-stack release journeys", () => {
  test("create-account: creates and reopens a persisted private Trip", async ({ page }) => {
    await signIn(page, "release-create@example.com");
    await page.goto("/trips/new");
    await expect(page.getByText(/Signed in as/)).toBeVisible();
    await page.getByLabel("Trip name").fill("Persisted Lisbon");
    await page.getByRole("button", { name: "Save trip" }).click();
    await expect(page).toHaveURL(/\/trips\/[^/]+\/itinerary/);
    await page.reload();
    await expect(page.getByText("Persisted Lisbon", { exact: true })).toBeVisible();
  });

  test("structure-itinerary: edits a persisted timeline item", async ({ page }) => {
    await signIn(page, "release-plan@example.com");
    const trip = await createTrip(page, "Structured Rome");
    const day = await createDay(page, trip, "2026-09-10");
    const item = await api<{ item: { id: string }; revision: number }>(
      page,
      `/v1/trips/${trip.id}/items`,
      {
        body: { dayId: day.day.id, title: "Free afternoon", type: "FREE_TIME" },
        headers: { "if-match": String(day.revision) },
        method: "POST",
      },
    );
    await page.goto(`/trips/${trip.id}/itinerary?day=${day.day.id}&item=${item.body.item.id}`);
    await page.getByLabel("Edit start").fill("14:30");
    await page.getByRole("button", { name: "Save item details" }).click();
    await page.reload();
    await expect(page.getByLabel("Edit start")).toHaveValue("14:30");
  });

  test("collaborate: a guest joins through the real share boundary", async ({ browser, page }) => {
    await signIn(page, "release-owner@example.com");
    const trip = await createTrip(page, "Shared Porto");
    const share = await api<{ code: string }>(page, `/v1/trips/${trip.id}/share-links`, {
      headers: { "if-match": String(trip.revision) },
      method: "POST",
    });
    const guestContext = await browser.newContext();
    const guest = await guestContext.newPage();
    await guest.goto(`/join?code=${share.body.code}`);
    await guest.getByLabel("Nickname").fill("Mia");
    await guest.getByRole("button", { name: "Join trip" }).click();
    await expect(guest).toHaveURL(new RegExp(`/trips/${trip.id}`));
    await page.goto(`/trips/${trip.id}/travelers`);
    await expect(page.getByText("Mia")).toBeVisible();
    await guestContext.close();
  });

  test("plan-places-map: the real Trip degrades without Google", async ({ page }) => {
    await signIn(page, "release-geo@example.com");
    const trip = await createTrip(page, "Geography Lisbon");
    const day = await createDay(page, trip);
    await api(page, `/v1/trips/${trip.id}/items`, {
      body: { dayId: day.day.id, title: "Alfama", type: "PLACE" },
      headers: { "if-match": String(day.revision) },
      method: "POST",
    });
    await page.goto(`/trips/${trip.id}/itinerary`);
    await page.getByLabel("Search a place").fill("Alfama");
    await page.getByRole("button", { name: "Search places" }).click();
    await expect(page.getByRole("status")).toContainText(/unavailable/i);
    await expect(page.getByRole("list", { name: "Trip timeline" })).toContainText("Alfama");
  });

  test("review-revise: Ambla fails closed without hiding planning", async ({ page }) => {
    await signIn(page, "release-ambla@example.com");
    const trip = await createTrip(page, "Ambla Rome");
    await page.goto(`/trips/${trip.id}/itinerary`);
    await page.getByLabel("Question about this trip").fill("What should I review?");
    await page.getByRole("button", { name: "Ask Ambla" }).click();
    await expect(page.getByText(/continue planning manually/i)).toBeVisible();
    await expect(page.getByLabel("Item title")).toBeVisible();
  });

  test("ideas-inbox-overview: captures input in PostgreSQL", async ({ page }) => {
    await signIn(page, "release-capture@example.com");
    const trip = await createTrip(page, "Capture Madrid");
    await page.goto(`/trips/${trip.id}/ideas`);
    await page.getByLabel("Idea title").fill("Retiro picnic");
    await page.getByRole("button", { name: "Save idea" }).click();
    await expect(page.getByText("Retiro picnic")).toBeVisible();
    await page.goto(`/trips/${trip.id}/inbox`);
    await page.getByLabel("Note").fill("Dinner near the museum");
    await page.getByRole("button", { name: "Add note" }).click();
    await expect(page.getByText(/Dinner near the museum/i)).toBeVisible();
  });

  test("active-today: projects a real current-day itinerary", async ({ page }) => {
    await signIn(page, "release-today@example.com");
    const trip = await createTrip(page, "Today São Paulo");
    const day = await createDay(page, trip, new Date().toISOString().slice(0, 10));
    await api(page, `/v1/trips/${trip.id}/items`, {
      body: { dayId: day.day.id, startTime: "23:00", title: "Evening walk", type: "ACTIVITY" },
      headers: { "if-match": String(day.revision) },
      method: "POST",
    });
    await page.goto(`/trips/${trip.id}/today`);
    await expect(page.getByText("Evening walk")).toBeVisible();
  });

  test("road-journey: creates and reopens a Road Journey", async ({ page }) => {
    await signIn(page, "release-road@example.com");
    const trip = await createTrip(page, "Road Minas");
    const day = await createDay(page, trip);
    const origin = await api<{ item: { id: string }; revision: number }>(
      page,
      `/v1/trips/${trip.id}/items`,
      {
        body: { dayId: day.day.id, title: "Belo Horizonte", type: "PLACE" },
        headers: { "if-match": String(day.revision) },
        method: "POST",
      },
    );
    const destination = await api<{ item: { id: string } }>(page, `/v1/trips/${trip.id}/items`, {
      body: { dayId: day.day.id, title: "Tiradentes", type: "PLACE" },
      headers: { "if-match": String(origin.body.revision) },
      method: "POST",
    });
    await page.goto(`/trips/${trip.id}/journey`);
    await page.getByLabel("Journey origin").selectOption(origin.body.item.id);
    await page.getByLabel("Journey destination").selectOption(destination.body.item.id);
    await page.getByRole("button", { name: "Create Road Journey" }).click();
    await expect(page.getByRole("heading", { name: "Belo Horizonte → Tiradentes" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Belo Horizonte → Tiradentes" })).toBeVisible();
  });
});
