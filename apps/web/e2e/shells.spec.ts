import { stubSignedInSession } from "./a11y";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const requiredWidths = [320, 360, 390, 430, 768, 1024, 1280, 1440, 1600] as const;

test("shell reflows without overflow at every canonical breakpoint", async ({ page }) => {
  await stubSignedInSession(page);
  for (const width of requiredWidths) {
    await page.setViewportSize({ height: 900, width });
    await page.goto("/home");

    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));

    expect(dimensions.scrollWidth, `${width}px viewport`).toBeLessThanOrEqual(
      dimensions.clientWidth,
    );
  }
});

test("visible shell navigation is keyboard operable and named", async ({ page }) => {
  await stubSignedInSession(page);
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto("/home");

  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  const navigation = page.getByRole("navigation", { name: "Global navigation" });
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Home" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(navigation.getByRole("link", { name: "New Trip" })).toHaveAccessibleName("New Trip");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();

  for (const link of await navigation.getByRole("link").all()) {
    const box = await link.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
});

test("shell has no serious detectable accessibility violations", async ({ page }) => {
  await stubSignedInSession(page);
  await page.setViewportSize({ height: 900, width: 1280 });
  await page.goto("/home");

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();

  expect(
    results.violations.filter(({ impact }) => impact === "critical" || impact === "serious"),
  ).toEqual([]);
});

test("compact desktop wordmark stays ambla and keeps sign-out reachable", async ({ page }) => {
  await stubSignedInSession(page);
  await page.setViewportSize({ height: 900, width: 1024 });
  await page.goto("/home");

  const wordmark = page.getByRole("link", { name: "Ambla home" });
  await expect(wordmark).toBeVisible();
  await expect(wordmark).toHaveText("ambla");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("reduced motion and the product font are active", async ({ page }) => {
  await stubSignedInSession(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/home");

  const foundations = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const body = getComputedStyle(document.body);
    return {
      fontFamily: body.fontFamily,
      motionFast: root.getPropertyValue("--motion-fast").trim(),
    };
  });

  expect(foundations.fontFamily).toContain("Instrument Sans");
  expect(foundations.motionFast).toBe("0s");
});
