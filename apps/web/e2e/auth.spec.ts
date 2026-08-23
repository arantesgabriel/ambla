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
