import { InvalidInboxEntryError, UnsafeInboxUrlError } from "./errors.js";
import type { BookingType } from "./booking.js";
import type { EvidenceLevel, SourceReference } from "./provenance.js";
import { createSourceReference } from "./provenance.js";
import type { TripItemType } from "./trip-item.js";

export const INBOX_ENTRY_STATUSES = [
  "UNPROCESSED",
  "RECOGNIZED",
  "PROCESSED",
  "DISMISSED",
] as const;
export type InboxEntryStatus = (typeof INBOX_ENTRY_STATUSES)[number];

export const INBOX_CONTENT_TYPES = ["TEXT", "URL"] as const;
export type InboxContentType = (typeof INBOX_CONTENT_TYPES)[number];

export const INBOX_CANDIDATE_KINDS = ["IDEA", "PLACE", "BOOKING", "UNKNOWN"] as const;
export type InboxCandidateKind = (typeof INBOX_CANDIDATE_KINDS)[number];

export const INBOX_ACCEPT_TARGETS = ["IDEA", "ITINERARY", "BOOKING"] as const;
export type InboxAcceptTarget = (typeof INBOX_ACCEPT_TARGETS)[number];

export const MAX_INBOX_TEXT_CHARS = 16_384;
export const MAX_INBOX_URL_CHARS = 2_048;

export interface InboxCandidate {
  readonly bookingType?: BookingType;
  readonly evidence: EvidenceLevel;
  readonly extractionFailed?: boolean;
  readonly itemType?: TripItemType;
  readonly kind: InboxCandidateKind;
  readonly notes?: string;
  readonly title: string;
}

export interface InboxEntry {
  readonly candidate?: InboxCandidate;
  readonly contentType: InboxContentType;
  readonly createdAt: Date;
  readonly createdByParticipantId: string;
  readonly id: string;
  readonly processedAt?: Date;
  readonly processedIntoBookingId?: string;
  readonly processedIntoTripItemId?: string;
  readonly rawContent: string;
  readonly source?: SourceReference;
  readonly sourceUrl?: string;
  readonly status: InboxEntryStatus;
  readonly tripId: string;
  readonly updatedAt: Date;
}

const blockedHostnames = new Set(["localhost", "metadata.google.internal", "metadata.internal"]);

const allowedTransitions: Record<InboxEntryStatus, readonly InboxEntryStatus[]> = {
  DISMISSED: [],
  PROCESSED: [],
  RECOGNIZED: ["PROCESSED", "DISMISSED", "RECOGNIZED"],
  UNPROCESSED: ["RECOGNIZED", "DISMISSED"],
};

export function assertSafeExternalUrl(value: string): URL {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_INBOX_URL_CHARS) {
    throw new UnsafeInboxUrlError("Paste an http or https link.");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new UnsafeInboxUrlError("Paste an http or https link.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new UnsafeInboxUrlError("Only http and https links can be captured.");
  }
  if (parsed.username || parsed.password) {
    throw new UnsafeInboxUrlError("That link cannot be fetched safely.");
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (blockedHostnames.has(hostname) || hostname.endsWith(".localhost")) {
    throw new UnsafeInboxUrlError("That link cannot be fetched safely.");
  }
  if (isBlockedIpLiteral(hostname)) {
    throw new UnsafeInboxUrlError("That link cannot be fetched safely.");
  }
  return parsed;
}

export function isBlockedIpLiteral(hostname: string): boolean {
  if (hostname === "::1" || hostname === "0.0.0.0" || hostname === "::") {
    return true;
  }
  if (hostname.includes(":")) {
    const first = hostname.split(":")[0]?.toLowerCase() ?? "";
    return (
      first === "fe80" ||
      first === "fc00" ||
      first === "fd00" ||
      first.startsWith("fc") ||
      first.startsWith("fd") ||
      hostname.startsWith("::ffff:127.") ||
      hostname.startsWith("::ffff:10.") ||
      hostname.startsWith("::ffff:192.168.") ||
      hostname.startsWith("::ffff:169.254.")
    );
  }
  const parts = hostname.split(".").map((part) => Number.parseInt(part, 10));
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return false;
  }
  const [a = 0, b = 0] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a === 255 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

export function createInboxEntry(input: {
  contentType: InboxContentType;
  createdAt: Date;
  createdByParticipantId: string;
  id: string;
  rawContent: string;
  sourceUrl?: string;
  tripId: string;
}): InboxEntry {
  const rawContent = input.rawContent.trim();
  if (rawContent.length === 0) {
    throw new InvalidInboxEntryError("Paste some text or a link to capture.");
  }
  if (input.contentType === "TEXT" && rawContent.length > MAX_INBOX_TEXT_CHARS) {
    throw new InvalidInboxEntryError("That note is too long to capture.");
  }
  let sourceUrl = input.sourceUrl?.trim();
  if (input.contentType === "URL") {
    const parsed = assertSafeExternalUrl(sourceUrl || rawContent);
    sourceUrl = parsed.toString();
  } else if (sourceUrl) {
    sourceUrl = assertSafeExternalUrl(sourceUrl).toString();
  }
  return {
    contentType: input.contentType,
    createdAt: input.createdAt,
    createdByParticipantId: input.createdByParticipantId,
    id: input.id,
    rawContent: input.contentType === "URL" ? (sourceUrl ?? rawContent) : rawContent,
    status: "UNPROCESSED",
    tripId: input.tripId,
    updatedAt: input.createdAt,
    ...(sourceUrl === undefined
      ? {}
      : {
          source: createSourceReference({
            observedAt: input.createdAt,
            provider: "TRAVELER",
            sourceType: "USER",
            url: sourceUrl,
          }),
          sourceUrl,
        }),
  };
}

export function recognizeInboxCandidate(input: {
  excerpt?: string;
  extractionFailed?: boolean;
  rawContent: string;
  sourceUrl?: string;
  title?: string;
}): InboxCandidate {
  const text = [input.title, input.excerpt, input.rawContent].filter(Boolean).join("\n");
  const firstLine =
    input.title?.trim() ||
    firstMeaningfulLine(input.rawContent) ||
    hostnameAsTitle(input.sourceUrl) ||
    "Captured note";
  const lower = text.toLowerCase();
  const notes = notesFrom(input.rawContent, firstLine);
  const bookingType = bookingTypeFrom(lower);
  if (looksLikeBooking(lower)) {
    return {
      evidence: input.extractionFailed ? "UNVERIFIED" : "USER_CONFIRMED",
      kind: "BOOKING",
      title: firstLine.slice(0, 120),
      ...(input.extractionFailed === undefined ? {} : { extractionFailed: input.extractionFailed }),
      ...(bookingType === undefined ? {} : { bookingType }),
      ...(notes === undefined ? {} : { notes }),
    };
  }
  if (input.sourceUrl || /https?:\/\//i.test(input.rawContent)) {
    return {
      evidence: input.extractionFailed ? "UNVERIFIED" : "TRUSTED_SOURCE",
      itemType: "PLACE",
      kind: "PLACE",
      title: firstLine.slice(0, 120),
      ...(input.extractionFailed === undefined ? {} : { extractionFailed: input.extractionFailed }),
      ...(notes === undefined ? {} : { notes }),
    };
  }
  return {
    evidence: "USER_CONFIRMED",
    itemType: "CUSTOM",
    kind: "IDEA",
    title: firstLine.slice(0, 120),
    ...(input.extractionFailed === undefined ? {} : { extractionFailed: input.extractionFailed }),
    ...(notes === undefined ? {} : { notes }),
  };
}

export function markInboxRecognized(
  entry: InboxEntry,
  candidate: InboxCandidate,
  at: Date,
): InboxEntry {
  assertTransition(entry, "RECOGNIZED");
  return {
    ...entry,
    candidate,
    status: "RECOGNIZED",
    updatedAt: at,
  };
}

export function updateInboxCandidate(
  entry: InboxEntry,
  patch: Partial<Pick<InboxCandidate, "kind" | "notes" | "title" | "itemType" | "bookingType">>,
  at: Date,
): InboxEntry {
  if (entry.status !== "UNPROCESSED" && entry.status !== "RECOGNIZED") {
    throw new InvalidInboxEntryError("This capture can no longer be edited.");
  }
  const base = entry.candidate ?? recognizeInboxCandidate({ rawContent: entry.rawContent });
  const title = (patch.title ?? base.title).trim();
  if (title.length === 0) {
    throw new InvalidInboxEntryError("A candidate needs a title before it can be accepted.");
  }
  const notes = patch.notes === undefined ? base.notes : patch.notes.trim() || undefined;
  return {
    ...entry,
    candidate: {
      evidence: base.evidence,
      kind: patch.kind ?? base.kind,
      title,
      ...(base.extractionFailed === undefined ? {} : { extractionFailed: base.extractionFailed }),
      ...(notes === undefined ? {} : { notes }),
      ...(patch.itemType === undefined
        ? base.itemType === undefined
          ? {}
          : { itemType: base.itemType }
        : { itemType: patch.itemType }),
      ...(patch.bookingType === undefined
        ? base.bookingType === undefined
          ? {}
          : { bookingType: base.bookingType }
        : { bookingType: patch.bookingType }),
    },
    status: "RECOGNIZED",
    updatedAt: at,
  };
}

export function dismissInboxEntry(entry: InboxEntry, at: Date): InboxEntry {
  assertTransition(entry, "DISMISSED");
  return {
    ...entry,
    status: "DISMISSED",
    updatedAt: at,
  };
}

export function markInboxProcessed(
  entry: InboxEntry,
  input: { at: Date; bookingId?: string; tripItemId?: string },
): InboxEntry {
  assertTransition(entry, "PROCESSED");
  if (!input.bookingId && !input.tripItemId) {
    throw new InvalidInboxEntryError("Accepting a capture must create an item or a booking.");
  }
  return {
    ...entry,
    processedAt: input.at,
    status: "PROCESSED",
    updatedAt: input.at,
    ...(input.bookingId === undefined ? {} : { processedIntoBookingId: input.bookingId }),
    ...(input.tripItemId === undefined ? {} : { processedIntoTripItemId: input.tripItemId }),
  };
}

export function inboxSourceSurvives(entry: InboxEntry): boolean {
  return entry.rawContent.length > 0;
}

function assertTransition(entry: InboxEntry, status: InboxEntryStatus): void {
  if (entry.status === status) {
    return;
  }
  if (!allowedTransitions[entry.status].includes(status)) {
    throw new InvalidInboxEntryError("This capture cannot change that way.");
  }
}

function firstMeaningfulLine(raw: string): string | undefined {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !/^https?:\/\//i.test(line));
}

function hostnameAsTitle(url?: string): string | undefined {
  if (!url) {
    return undefined;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

function looksLikeBooking(text: string): boolean {
  return /(confirmation|reservation|booking|hotel|flight|pnr|check-in)/i.test(text);
}

function bookingTypeFrom(text: string): BookingType | undefined {
  if (text.includes("flight")) {
    return "FLIGHT";
  }
  if (text.includes("hotel") || text.includes("lodging")) {
    return "LODGING";
  }
  if (text.includes("train")) {
    return "TRAIN";
  }
  if (text.includes("restaurant")) {
    return "RESTAURANT";
  }
  return "OTHER";
}

function notesFrom(raw: string, title: string): string | undefined {
  const remainder = raw.replace(title, "").trim();
  return remainder.length > 0 ? remainder.slice(0, 2_000) : undefined;
}
