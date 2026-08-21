import { InvalidTripStateError } from "./errors.js";
import type { User } from "./user.js";

export const OPERATIONAL_LOG_RETENTION_DAYS = 30;
export const PERSONAL_DATA_PURGE_DAYS = 30;

export const PRIVACY_REQUEST_KINDS = ["ACCESS", "CORRECTION", "EXPORT", "DELETION"] as const;
export type PrivacyRequestKind = (typeof PRIVACY_REQUEST_KINDS)[number];

export const PRIVACY_REQUEST_STATUSES = ["ACCEPTED", "COMPLETED"] as const;
export type PrivacyRequestStatus = (typeof PRIVACY_REQUEST_STATUSES)[number];

export interface ProcessingCategory {
  readonly id: string;
  readonly legalBasis: string;
  readonly purpose: string;
  readonly retention: string;
  readonly title: string;
}

export const PROCESSING_INVENTORY: readonly ProcessingCategory[] = [
  {
    id: "account-identity",
    legalBasis: "LGPD Art. 7, V — performance of the travel-companion contract",
    purpose: "Authenticate the traveler and keep a private AMBLA User distinct from AuthIdentity.",
    retention: "Until account deletion, then primary data is purged within 30 days",
    title: "Account identity",
  },
  {
    id: "trip-content",
    legalBasis: "LGPD Art. 7, V — performance of the travel-companion contract",
    purpose: "Store Trips, items, days, destinations, and itinerary truth the traveler created.",
    retention: "Until the traveler deletes the Trip or account, subject to 30-day purge",
    title: "Trip content",
  },
  {
    id: "collaboration",
    legalBasis: "LGPD Art. 7, V — performance of the travel-companion contract",
    purpose: "Record TripParticipants, GuestIdentities, and hashed share capabilities.",
    retention: "While the Trip remains, then purge with the account except hashed capability logs",
    title: "Collaboration",
  },
  {
    id: "bookings",
    legalBasis: "LGPD Art. 7, V — performance of the travel-companion contract",
    purpose: "Keep Booking records independent of TripItems, including confirmation codes at rest.",
    retention: "Until Trip or account deletion, then purge within 30 days",
    title: "Bookings",
  },
  {
    id: "ambla-telemetry",
    legalBasis: "LGPD Art. 7, IX — legitimate interest in operating a private AI capability",
    purpose: "Record provider, model, latency, token counts, and validation — never raw prompts.",
    retention: "30 days of operational telemetry by default",
    title: "Ambla operational telemetry",
  },
  {
    id: "operational-logs",
    legalBasis: "LGPD Art. 7, IX — legitimate interest in security and reliability",
    purpose:
      "Correlate requests and failures without tokens, precise location, or private AI text.",
    retention: `${OPERATIONAL_LOG_RETENTION_DAYS} days by default`,
    title: "Operational logs",
  },
  {
    id: "provider-spend",
    legalBasis: "LGPD Art. 7, IX — legitimate interest in controlling provider cost",
    purpose:
      "Attribute monthly provider spend by environment, capability, and estimated cost — never prompts or precise location.",
    retention: `${OPERATIONAL_LOG_RETENTION_DAYS} days of operational telemetry by default`,
    title: "Provider cost telemetry",
  },
  {
    id: "foreground-location",
    legalBasis: "LGPD Art. 7, I — specific consent for optional foreground CurrentPositionContext",
    purpose: "Optionally enrich Today and Road Journey while the app is in the foreground.",
    retention: "Ephemeral session context only — CurrentPositionContext is never LocationHistory",
    title: "Foreground location",
  },
  {
    id: "privacy-requests",
    legalBasis: "LGPD Art. 7, II — legal obligation to evidence data-subject rights",
    purpose: "Record access, correction, export, and deletion requests and purge timing.",
    retention: "Lawful evidence of the request after primary personal data is purged",
    title: "Privacy requests",
  },
];

export interface PrivacyRequest {
  readonly completedAt?: Date;
  readonly id: string;
  readonly kind: PrivacyRequestKind;
  readonly purgeDueAt?: Date;
  readonly requestedAt: Date;
  readonly status: PrivacyRequestStatus;
  readonly userId: string;
}

export interface CreatePrivacyRequestInput {
  readonly id: string;
  readonly kind: PrivacyRequestKind;
  readonly requestedAt: Date;
  readonly userId: string;
}

export function schedulePersonalDataPurge(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + PERSONAL_DATA_PURGE_DAYS * 24 * 60 * 60 * 1000);
}

export function createPrivacyRequest(input: CreatePrivacyRequestInput): PrivacyRequest {
  return {
    id: input.id,
    kind: input.kind,
    requestedAt: input.requestedAt,
    status: "ACCEPTED",
    userId: input.userId,
    ...(input.kind === "DELETION"
      ? { purgeDueAt: schedulePersonalDataPurge(input.requestedAt) }
      : {}),
  };
}

export function completePrivacyRequest(request: PrivacyRequest, completedAt: Date): PrivacyRequest {
  return {
    ...request,
    completedAt,
    status: "COMPLETED",
  };
}

export function isPersonalDataPurgeDue(request: PrivacyRequest, now: Date): boolean {
  return (
    request.kind === "DELETION" && request.purgeDueAt !== undefined && now >= request.purgeDueAt
  );
}

export function correctUserDisplayName(user: User, displayName: string): User {
  const next = displayName.trim();
  if (next.length === 0) {
    throw new InvalidTripStateError("Display name cannot be empty.");
  }
  return { ...user, displayName: next };
}

export function anonymizeUser(user: User, now: Date, request: PrivacyRequest): User {
  if (!isPersonalDataPurgeDue(request, now)) {
    throw new InvalidTripStateError("Personal data cannot be purged before the recorded due date.");
  }
  return {
    authUserId: user.authUserId,
    createdAt: user.createdAt,
    displayName: "Deleted traveler",
    id: user.id,
    purgedAt: now,
  };
}
