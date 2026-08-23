import { describe, expect, it } from "vitest";

import { DEFAULT_AUTHENTICATED_DESTINATION, sanitizeReturnTo } from "./auth";

describe("sanitizeReturnTo", () => {
  it("keeps same-origin paths", () => {
    expect(sanitizeReturnTo("/trips/new")).toBe("/trips/new");
    expect(sanitizeReturnTo("/join?code=LISBON")).toBe("/join?code=LISBON");
    expect(sanitizeReturnTo("/trips/abc/itinerary")).toBe("/trips/abc/itinerary");
  });

  it("falls back to the product home when missing", () => {
    expect(sanitizeReturnTo(null)).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo(undefined)).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
  });

  it("rejects absolute, protocol-relative and escaped destinations", () => {
    expect(sanitizeReturnTo("https://evil.example")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("//evil.example")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("/\\evil.example")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
    expect(sanitizeReturnTo("javascript:alert(1)")).toBe(DEFAULT_AUTHENTICATED_DESTINATION);
  });

  it("honors an explicit fallback", () => {
    expect(sanitizeReturnTo(null, "/trips/new")).toBe("/trips/new");
  });
});
