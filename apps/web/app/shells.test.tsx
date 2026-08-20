import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

const primitivesUrl = new URL("../../../packages/ui/src/primitives/index.tsx", import.meta.url);
const primitiveStylesUrl = new URL(
  "../../../packages/ui/src/primitives/primitives.module.css",
  import.meta.url,
);
const shellsUrl = new URL("../../../packages/ui/src/shells/index.tsx", import.meta.url);
const shellStylesUrl = new URL(
  "../../../packages/ui/src/shells/shells.module.css",
  import.meta.url,
);

describe("public UI contracts", () => {
  it("builds every interactive primitive on React Aria behavior", async () => {
    const source = await readFile(primitivesUrl, "utf8");

    for (const primitive of [
      "AriaButton",
      "AriaLink",
      "AriaTextField",
      "DialogTrigger",
      "AriaTabs",
      "MenuTrigger",
      "AriaPopover",
    ]) {
      expect(source).toContain(primitive);
    }

    expect(source).toContain('"aria-label": string');
    expect(source).toContain("FieldError");
    expect(source).toContain('slot="close"');
  });

  it("defines visible keyboard focus and canonical touch targets", async () => {
    const css = await readFile(primitiveStylesUrl, "utf8");

    expect(css).toContain("[data-focus-visible]");
    expect(css).toContain("outline: 2px solid var(--focus-ring)");
    expect(css).toContain("min-height: var(--control-md)");
    expect(css).toContain("min-height: var(--control-lg)");
  });

  it("keeps canonical navigation and responsive shell recomposition", async () => {
    const [source, css] = await Promise.all([
      readFile(shellsUrl, "utf8"),
      readFile(shellStylesUrl, "utf8"),
    ]);

    expect(source).toContain('aria-label="Global navigation"');
    expect(source).toContain('aria-label="Trip navigation"');
    expect(source).toContain('label: "Overview"');
    expect(source).toContain('label: "Bookings"');
    expect(source).not.toContain('label: "Ambla"');
    expect(source).toContain("<main className={styles.globalMain}");
    expect(source).toContain("<main className={styles.focusMain}");
    expect(css).toContain("min-width: 0");
    expect(css).toContain("@media (min-width: 64rem)");
    expect(css).toContain("@media (min-width: 90rem)");
  });
});
