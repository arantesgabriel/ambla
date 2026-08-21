import { describe, expect, it, vi } from "vitest";

import { createEcbFxAdapter } from "./fx.js";

describe("ECB FX adapter", () => {
  it("derives a live cross-currency quote from the ECB euro reference table", async () => {
    const fetchImplementation = vi
      .fn()
      .mockResolvedValue(
        new Response(
          '<Cube><Cube time="2026-08-20"><Cube currency="USD" rate="1.20"/><Cube currency="BRL" rate="6.00"/></Cube></Cube>',
          { status: 200 },
        ),
      );
    const quote = await createEcbFxAdapter({ fetchImplementation }).quote("USD", "BRL");

    expect(quote).toEqual({
      observedAt: new Date("2026-08-20T00:00:00.000Z"),
      rate: 5,
      source: "ECB",
    });
    expect(fetchImplementation).toHaveBeenCalledOnce();
  });
});
