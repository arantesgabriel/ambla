import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("privacy rights stay operable without visible AI credits", async ({ page }) => {
  await page.route("**/v1/me", async (route) => {
    if (route.request().method() === "PATCH") {
      await route.fulfill({
        body: JSON.stringify({
          createdAt: "2026-08-21T12:00:00.000Z",
          displayName: "Ana C.",
          id: "user-1",
        }),
        contentType: "application/json",
      });
      return;
    }
    await route.fulfill({
      body: JSON.stringify({
        createdAt: "2026-08-21T12:00:00.000Z",
        displayName: "Ana",
        id: "user-1",
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/privacy/inventory", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        categories: [
          {
            id: "operational-logs",
            legalBasis: "LGPD Art. 7, IX — legitimate interest in security and reliability",
            purpose: "Correlate failures without tokens or precise location.",
            retention: "30 days by default",
            title: "Operational logs",
          },
        ],
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/me/export", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        exportedAt: "2026-08-21T12:00:00.000Z",
        inventory: [],
        trips: [{ id: "trip-1", name: "Lisbon together" }],
        user: {
          createdAt: "2026-08-21T12:00:00.000Z",
          displayName: "Ana C.",
          id: "user-1",
        },
      }),
      contentType: "application/json",
    });
  });
  await page.route("**/v1/me/deletion-requests", async (route) => {
    await route.fulfill({
      body: JSON.stringify({
        kind: "DELETION",
        purgeDueAt: "2026-09-20T12:00:00.000Z",
        requestedAt: "2026-08-21T12:00:00.000Z",
        status: "ACCEPTED",
      }),
      contentType: "application/json",
    });
  });

  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Your data, your rights" })).toBeVisible();
  await expect(page.getByLabel("Display name")).toHaveValue("Ana");
  await page.getByLabel("Display name").fill("Ana C.");
  await page.getByRole("button", { name: "Save name" }).click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText(/Primary data purge scheduled/)).toBeVisible();
  await expect(page.getByText(/credit/i)).toHaveCount(0);

  const results = await new AxeBuilder({ page }).disableRules(["color-contrast"]).analyze();
  expect(results.violations).toEqual([]);
});
