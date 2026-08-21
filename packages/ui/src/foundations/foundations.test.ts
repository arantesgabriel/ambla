import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

const foundationsUrl = new URL("./foundations.css", import.meta.url);

describe("AMBLA foundations", () => {
  it("publishes the canonical semantic tokens and responsive modes", async () => {
    const css = await readFile(foundationsUrl, "utf8");

    expect(css).toContain("--bg-canvas: #faf7f2");
    expect(css).toContain("--action-primary: #b84e35");
    expect(css).toContain("--focus-ring: #456c7a");
    expect(css).toContain("--control-md: 44px");
    expect(css).toContain('--font-sans: "Instrument Sans Variable"');
    expect(css).toContain("@media (min-width: 48rem)");
    expect(css).toContain("@media (min-width: 64rem)");
    expect(css).toContain("@media (min-width: 90rem)");
  });

  it("removes nonessential motion when reduced motion is requested", async () => {
    const css = await readFile(foundationsUrl, "utf8");

    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toMatch(/--motion-fast:\s*0ms/);
    expect(css).toMatch(/scroll-behavior:\s*auto/);
    expect(css).toContain(".visually-hidden");
  });
});
