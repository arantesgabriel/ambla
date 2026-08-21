import { describe, expect, it } from "vitest";

import { InvalidInboxEntryError, UnsafeInboxUrlError } from "./errors.js";
import {
  assertSafeExternalUrl,
  createInboxEntry,
  dismissInboxEntry,
  markInboxProcessed,
  markInboxRecognized,
  recognizeInboxCandidate,
  updateInboxCandidate,
} from "./inbox.js";

const at = new Date("2026-08-20T12:00:00.000Z");

describe("inbox capture", () => {
  it("keeps a manual idea-like text capture unprocessed until recognized", () => {
    const entry = createInboxEntry({
      contentType: "TEXT",
      createdAt: at,
      createdByParticipantId: "guest-1",
      id: "inbox-1",
      rawContent: "Sunset at Miradouro\nMaybe Thursday",
      tripId: "trip-1",
    });
    expect(entry.status).toBe("UNPROCESSED");
    expect(entry.rawContent).toContain("Sunset at Miradouro");
    const recognized = markInboxRecognized(
      entry,
      recognizeInboxCandidate({ rawContent: entry.rawContent }),
      at,
    );
    expect(recognized.status).toBe("RECOGNIZED");
    expect(recognized.candidate?.kind).toBe("IDEA");
    expect(recognized.candidate?.title).toBe("Sunset at Miradouro");
    expect(recognized.rawContent).toBe(entry.rawContent);
  });

  it("turns a URL into a reviewable candidate and keeps the source when extraction fails", () => {
    const entry = createInboxEntry({
      contentType: "URL",
      createdAt: at,
      createdByParticipantId: "owner-1",
      id: "inbox-2",
      rawContent: "https://example.com/hotel",
      tripId: "trip-1",
    });
    const recognized = markInboxRecognized(
      entry,
      recognizeInboxCandidate({
        extractionFailed: true,
        rawContent: entry.rawContent,
        ...(entry.sourceUrl === undefined ? {} : { sourceUrl: entry.sourceUrl }),
      }),
      at,
    );
    expect(recognized.sourceUrl).toBe("https://example.com/hotel");
    expect(recognized.candidate?.extractionFailed).toBe(true);
    expect(recognized.rawContent).toContain("https://example.com/hotel");
  });

  it("rejects localhost and private URL literals before any fetch", () => {
    expect(() => assertSafeExternalUrl("http://127.0.0.1/admin")).toThrow(UnsafeInboxUrlError);
    expect(() => assertSafeExternalUrl("http://localhost/secret")).toThrow(UnsafeInboxUrlError);
    expect(() => assertSafeExternalUrl("http://192.168.0.12/x")).toThrow(UnsafeInboxUrlError);
    expect(() => assertSafeExternalUrl("file:///etc/passwd")).toThrow(UnsafeInboxUrlError);
  });

  it("accepts into an item without destroying origin, and dismiss preserves the capture", () => {
    const entry = createInboxEntry({
      contentType: "TEXT",
      createdAt: at,
      createdByParticipantId: "owner-1",
      id: "inbox-3",
      rawContent: "Flight TAP confirmation ABC",
      tripId: "trip-1",
    });
    const recognized = markInboxRecognized(
      entry,
      recognizeInboxCandidate({ rawContent: entry.rawContent }),
      at,
    );
    expect(recognized.candidate?.kind).toBe("BOOKING");
    const processed = markInboxProcessed(recognized, { at, bookingId: "booking-1" });
    expect(processed.status).toBe("PROCESSED");
    expect(processed.rawContent).toContain("Flight TAP");
    expect(processed.processedIntoBookingId).toBe("booking-1");
    const other = createInboxEntry({
      contentType: "TEXT",
      createdAt: at,
      createdByParticipantId: "guest-1",
      id: "inbox-4",
      rawContent: "Maybe a bakery",
      tripId: "trip-1",
    });
    const dismissed = dismissInboxEntry(other, at);
    expect(dismissed.status).toBe("DISMISSED");
    expect(dismissed.rawContent).toBe("Maybe a bakery");
    expect(() => markInboxProcessed(dismissed, { at, tripItemId: "item-1" })).toThrow(
      InvalidInboxEntryError,
    );
  });

  it("lets a traveler edit a recognized candidate title before accept", () => {
    const entry = createInboxEntry({
      contentType: "TEXT",
      createdAt: at,
      createdByParticipantId: "owner-1",
      id: "inbox-5",
      rawContent: "https://maps.example/place",
      tripId: "trip-1",
    });
    const edited = updateInboxCandidate(entry, { title: "LX Factory" }, at);
    expect(edited.status).toBe("RECOGNIZED");
    expect(edited.candidate?.title).toBe("LX Factory");
  });
});
