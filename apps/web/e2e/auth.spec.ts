import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("draft value appears before account, then Magic Link stays generic", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /hydration|server rendered html/i.test(message.text())) {
      hydrationErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    if (/hydration|server rendered html/i.test(error.message)) {
      hydrationErrors.push(error.message);
    }
  });
  await page.route("**/v1/auth/methods", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ google: true, magicLink: true, password: false }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });
  await page.route("**/v1/auth/magic-link", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        detail: "If that email can receive mail, we sent a sign-in link.",
        status: "accepted",
      }),
      contentType: "application/json",
    });
  });

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/trips/new");
  await page.getByLabel("Trip name").fill("Lisbon together");
  await page.getByLabel("Destination").fill("Lisbon");
  await expect(page.getByRole("heading", { name: "Lisbon together" })).toBeVisible();
  await page.getByRole("button", { name: "Save trip" }).click();
  await expect(page.getByLabel(/password/i)).toHaveCount(0);
  await page.getByLabel("Email").fill("ana@example.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(
    "If that email can receive mail, we sent a sign-in link.",
  );

  await page.reload();
  await expect(page.getByLabel("Trip name")).toHaveValue("Lisbon together");
  expect(hydrationErrors).toEqual([]);

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});

test("an expired product request preserves a safe destination in one recovery transition", async ({
  page,
}) => {
  await page.route("**/v1/experience**", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        actor: {
          kind: "user",
          user: {
            createdAt: "2026-08-23T12:00:00.000Z",
            displayName: "Ana",
            id: "user-1",
          },
        },
        capabilities: [],
        destination: "/home",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "REGISTERED",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/home", async (route) => {
    await route.fulfill({ body: JSON.stringify({ detail: "Sign in to continue." }), status: 401 });
  });
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });
  await page.route("**/v1/auth/methods", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ google: false, magicLink: true, password: false }),
      contentType: "application/json",
    });
  });

  await page.goto("/home?from=trip");

  await expect(page).toHaveURL(/\/login\?returnTo=%2Fhome%3Ffrom%3Dtrip$/);
});

test("a Registered User can sign out from the shared product root", async ({ page }) => {
  await page.route("**/v1/experience**", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        actor: {
          kind: "user",
          user: {
            createdAt: "2026-08-23T12:00:00.000Z",
            displayName: "Ana",
            id: "user-1",
          },
        },
        capabilities: [],
        destination: "/home",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "REGISTERED",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/home", async (route) => {
    await route.fulfill({ body: JSON.stringify({ context: "empty" }), contentType: "application/json" });
  });
  await page.route("**/v1/auth/sign-out", async (route) => {
    await route.fulfill({ body: JSON.stringify({ success: true }), contentType: "application/json" });
  });
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });

  await page.goto("/home");
  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page).toHaveURL("/");
});

test("a Visitor persists the first Trip as Guest and reload sends the GuestSession", async ({
  page,
}) => {
  let reopenedWithGuestCookie = false;
  let onboardingCompleted = false;
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });
  await page.route("**/v1/auth/methods", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ google: false, magicLink: true, password: false }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/experience**", async (route) => {
    const guest = (await route.request().headerValue("cookie"))?.includes("ambla.guest_session");
    await route.fulfill({
      body: JSON.stringify({
        actor: guest ? { guestIdentityId: "guest-1", kind: "guest" } : { kind: "visitor" },
        capabilities: [],
        destination: "/home",
        onboarding: {
          currentVersion: 1,
          required: Boolean(guest && !onboardingCompleted),
          requiredSteps: guest && !onboardingCompleted
            ? ["identity-continuity", "guest-trip-basics"]
            : [],
        },
        registration: guest ? "GUEST" : "VISITOR",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/guest/trips", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ id: "trip-guest-1" }),
      contentType: "application/json",
      headers: { "set-cookie": "ambla.guest_session=guest-secret; Path=/; HttpOnly; SameSite=Lax" },
      status: 201,
    });
  });
  await page.route("**/v1/onboarding/complete", async (route) => {
    onboardingCompleted = true;
    await route.fulfill({
      body: JSON.stringify({
        completedAt: "2026-08-23T12:00:00.000Z",
        completedIntents: ["plan-trip"],
        completedVersion: 1,
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/trips/trip-guest-1", async (route) => {
    reopenedWithGuestCookie = Boolean(
      (await route.request().headerValue("cookie"))?.includes("ambla.guest_session=guest-secret"),
    );
    await route.fulfill({ body: JSON.stringify({ detail: "fixture" }), status: 503 });
  });

  await page.goto("/trips/new");
  await page.getByLabel("Trip name").fill("Lisbon together");
  await page.getByRole("button", { name: "Save trip" }).click();
  await page.getByLabel("Your name").fill("Mia");
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/\/trips\/trip-guest-1\/itinerary$/);
  await page.reload();
  await expect.poll(() => reopenedWithGuestCookie).toBe(true);
  await expect(page.getByRole("heading", { name: "This trip stays with this browser" })).toBeFocused();
  await page.getByRole("button", { name: "Continue to trip" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
