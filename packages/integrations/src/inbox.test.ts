import { describe, expect, it } from "vitest";

import { BlockedInboxUrlError } from "./errors.js";
import { createInboxUrlFetcher, isBlockedResolvedAddress } from "./inbox.js";

describe("inbox URL fetch SSRF defenses", () => {
  it("rejects DNS results that resolve to private addresses", async () => {
    const fetcher = createInboxUrlFetcher({
      lookup: async () => [{ address: "127.0.0.1" }],
    });
    await expect(fetcher.fetchUrl("https://evil.example")).rejects.toBeInstanceOf(
      BlockedInboxUrlError,
    );
  });

  it("extracts a title from html after public resolution", async () => {
    const fetcher = createInboxUrlFetcher({
      fetchImpl: async () =>
        new Response("<html><title>Hotel Roma</title><body>Stay</body></html>", {
          headers: { "content-type": "text/html" },
          status: 200,
        }),
      lookup: async () => [{ address: "93.184.216.34" }],
    });
    await expect(fetcher.fetchUrl("https://example.com/hotel")).resolves.toMatchObject({
      title: "Hotel Roma",
    });
  });

  it("re-validates redirect targets", async () => {
    const fetcher = createInboxUrlFetcher({
      fetchImpl: async () =>
        new Response(null, {
          headers: { location: "http://127.0.0.1/admin" },
          status: 302,
        }),
      lookup: async (hostname) =>
        hostname === "127.0.0.1" ? [{ address: "127.0.0.1" }] : [{ address: "93.184.216.34" }],
    });
    await expect(fetcher.fetchUrl("https://example.com/go")).rejects.toBeInstanceOf(
      BlockedInboxUrlError,
    );
  });

  it("treats link-local and RFC1918 addresses as blocked", () => {
    expect(isBlockedResolvedAddress("10.0.0.8")).toBe(true);
    expect(isBlockedResolvedAddress("169.254.1.1")).toBe(true);
    expect(isBlockedResolvedAddress("::ffff:192.168.1.9")).toBe(true);
    expect(isBlockedResolvedAddress("93.184.216.34")).toBe(false);
  });
});
