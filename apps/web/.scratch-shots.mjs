import { chromium } from "@playwright/test";
import fs from "node:fs";

const outDir = "/tmp/ambla-shots";
fs.mkdirSync(outDir, { recursive: true });
const base = process.env.BASE_URL ?? "http://localhost:3000";

const browser = await chromium.launch();

async function shoot(name, width, height, path, { full = true, reduced = false } = {}) {
  const context = await browser.newContext({
    reducedMotion: reduced ? "reduce" : "no-preference",
    viewport: { height, width },
  });
  const page = await context.newPage();
  await page.route("**/v1/me", (route) =>
    route.fulfill({ body: "{}", contentType: "application/json", status: 401 }),
  );
  await page.route("**/v1/auth/methods", (route) =>
    route.fulfill({
      body: JSON.stringify({ google: true, magicLink: true, password: false }),
      contentType: "application/json",
    }),
  );
  await page.goto(base + path, { waitUntil: "networkidle" });
  // Let scroll-linked demonstrations resolve when capturing full page.
  if (full) {
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1800);
  }
  await page.screenshot({ fullPage: full, path: `${outDir}/${name}.png` });
  await context.close();
  console.log("shot", name);
}

await shoot("landing-1440", 1440, 900, "/");
await shoot("landing-390", 390, 844, "/");
await shoot("landing-768", 768, 1024, "/");
await shoot("landing-320", 320, 700, "/");
await shoot("landing-reduced-1440", 1440, 900, "/", { reduced: true });
await shoot("login-1440", 1440, 900, "/login", { full: false });
await shoot("login-390", 390, 844, "/login", { full: false });
await browser.close();
