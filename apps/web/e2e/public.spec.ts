import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const requiredWidths = [320, 360, 390, 430, 768, 1024, 1280, 1440, 1600] as const;

async function stubAnonymous(page: Page) {
  await page.route("**/v1/me", (route) =>
    route.fulfill({ body: "{}", contentType: "application/json", status: 401 }),
  );
  await page.route("**/v1/auth/methods", (route) =>
    route.fulfill({
      body: JSON.stringify({ google: true, magicLink: true, password: false }),
      contentType: "application/json",
    }),
  );
  await page.route("**/v1/experience**", (route) =>
    route.fulfill({
      body: JSON.stringify({
        actor: { kind: "visitor" },
        capabilities: [],
        destination: "/home",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "VISITOR",
      }),
      contentType: "application/json",
    }),
  );
}

test("landing reflows without overflow at every canonical breakpoint", async ({ page }) => {
  await stubAnonymous(page);
  for (const width of requiredWidths) {
    await page.setViewportSize({ height: 900, width });
    await page.goto("/");

    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));

    expect(dimensions.scrollWidth, `${width}px viewport`).toBeLessThanOrEqual(
      dimensions.clientWidth,
    );
    if (width === 390) {
      await expect(
        page
          .getByRole("navigation", { name: "Public navigation" })
          .getByRole("link", { name: "Log in" }),
      ).toBeVisible();
    }
  }
});

test("landing gives anonymous visitors public navigation and a working story", async ({ page }) => {
  await stubAnonymous(page);
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");

  await expect(page.getByRole("heading", { name: /Travel better/ })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Public navigation" });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  // Product navigation must not be the anonymous default.
  await expect(page.getByRole("link", { name: "New Trip" })).toHaveCount(0);

  // Skip link lands on public main content.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  // Primary CTA reaches the draft flow.
  await page
    .getByRole("navigation", { name: "Public navigation" })
    .getByRole("link", { name: "Plan a trip" })
    .click();
  await expect(page).toHaveURL(/\/trips\/new/);
  await expect(page.getByLabel("Trip name")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Global navigation" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "New Trip" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
});

test("direct /home and /trips do not impersonate a signed-in product for visitors", async ({
  page,
}) => {
  await stubAnonymous(page);
  await page.goto("/home");
  await expect(page.getByRole("navigation", { name: "Global navigation" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Plan a trip" }).first()).toBeVisible();

  await page.goto("/trips");
  await expect(page.getByRole("navigation", { name: "Global navigation" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Log in" }).first()).toBeVisible();
});

test("landing has no serious accessibility violations, including reduced motion", async ({
  page,
}) => {
  await stubAnonymous(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/");

  // Reduced motion is an alternate presentation: content fully resolved.
  await expect(page.getByRole("heading", { name: /Travel better/ })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "One place where the trip holds together." }),
  ).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});

test("login offers passwordless auth and announces the magic link state", async ({ page }) => {
  await stubAnonymous(page);
  await page.route("**/v1/auth/magic-link", (route) =>
    route.fulfill({
      body: JSON.stringify({
        detail: "If that email can receive mail, we sent a sign-in link.",
        status: "accepted",
      }),
      contentType: "application/json",
    }),
  );
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/login?returnTo=%2Ftrips%2Fnew");

  await expect(page.getByRole("heading", { name: "Continue to your trips" })).toBeVisible();
  await expect(page.getByLabel(/password/i)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();

  await page.getByLabel("Email").fill("ana@example.com");
  await page.getByRole("button", { name: "Continue with email" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeFocused();
  await expect(page.getByRole("status")).toHaveText(
    "If that email can receive mail, we sent a sign-in link.",
  );
  await expect(page.getByRole("button", { name: "Send it again" })).toBeVisible();
  await page.getByRole("button", { name: "Use a different email" }).click();
  await expect(page.getByLabel("Email")).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});

test("expired magic link explains itself on the login surface", async ({ page }) => {
  await stubAnonymous(page);
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/login?error=EXPIRED_TOKEN");

  // Next's route announcer is also role="alert"; scope to the visible error.
  await expect(page.getByRole("alert").filter({ hasText: "no longer valid" })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("join explains an expired invite on the public surface", async ({ page }) => {
  await stubAnonymous(page);
  await page.route("**/v1/join", (route) =>
    route.fulfill({
      body: JSON.stringify({ detail: "This invite has expired." }),
      contentType: "application/json",
      status: 403,
    }),
  );
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/join?code=OLDINV");
  await page.getByLabel("Nickname").fill("Mia");
  await page.getByRole("button", { name: "Join trip" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "has expired" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Log in" })).toBeVisible();
});

test("authenticated travelers are returned to the product from the landing", async ({ page }) => {
  await page.route("**/v1/me", (route) =>
    route.fulfill({
      body: JSON.stringify({ displayName: "Ana", id: "user-1" }),
      contentType: "application/json",
    }),
  );
  await page.route("**/v1/experience**", (route) =>
    route.fulfill({
      body: JSON.stringify({
        actor: {
          kind: "user",
          user: {
            createdAt: "2026-08-20T12:00:00.000Z",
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
    }),
  );
  await page.route("**/v1/home", (route) =>
    route.fulfill({ body: JSON.stringify({ context: "empty" }), contentType: "application/json" }),
  );
  await page.goto("/");
  await expect(page).toHaveURL(/\/home/);
  await expect(page.getByRole("navigation", { name: "Global navigation" }).first()).toBeVisible();
});
