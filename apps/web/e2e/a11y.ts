import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export async function expectNoSeriousAxeViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
}

export async function expectNoHorizontalOverflow(page: Page, width: number): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth, `${width}px viewport`).toBeLessThanOrEqual(dimensions.clientWidth);
}

export async function stubAnonymousSession(page: Page): Promise<void> {
  await page.route("**/v1/me", async (route) => {
    await route.fulfill({ body: "{}", contentType: "application/json", status: 401 });
  });
  await page.route("**/v1/auth/methods", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ google: false, magicLink: true, password: false }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/home", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ context: "empty" }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/experience**", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        actor: { kind: "visitor" },
        capabilities: [],
        destination: "/home",
        onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
        registration: "VISITOR",
      }),
      contentType: "application/json",
    });
  });
}

export async function stubSignedInSession(page: Page): Promise<void> {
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
  await page.route("**/v1/home", async (route) => {
    await route.fulfill({
      body: JSON.stringify({ context: "empty" }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/experience**", async (route) => {
    await route.fulfill({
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
    });
  });
}
