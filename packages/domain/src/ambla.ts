import { InvalidAmblaOutputError, InvalidProposalError } from "./errors.js";
import { isDimensionFixed, type FlexibilityProfile } from "./flexibility.js";
import {
  createTripItem,
  sendTripItemToIdeas,
  updateTripItemDetails,
  type TripItem,
  type TripItemType,
} from "./trip-item.js";
import type { Booking } from "./booking.js";
import type { TravelConstraint, PacePreference } from "./profile.js";
import type { TravelLeg } from "./travel-leg.js";
import type { Trip } from "./trip.js";

export const AMBLA_OUTPUT_KINDS = [
  "ANSWER",
  "INSIGHT",
  "SUGGESTION",
  "PROPOSED_CHANGE",
  "INTENT",
  "BUILD",
] as const;
export type AmblaOutputKind = (typeof AMBLA_OUTPUT_KINDS)[number];

export const AMBLA_PROPOSAL_STATUSES = [
  "DRAFT",
  "PRESENTED",
  "APPLIED",
  "DISMISSED",
  "SUPERSEDED",
  "UNDONE",
] as const;
export type AmblaProposalStatus = (typeof AMBLA_PROPOSAL_STATUSES)[number];

export const CHANGE_OPERATION_TYPES = [
  "ADD_ITEM",
  "MOVE_ITEM",
  "UPDATE_ITEM",
  "UPDATE_SCHEDULE",
  "UPDATE_FLEXIBILITY",
  "REMOVE_FROM_PLAN",
  "ADD_ROUTE_STOP",
  "REMOVE_ROUTE_STOP",
  "REPLACE_ROUTE_STOP",
  "UPDATE_ROUTE_PLAN",
  "UPDATE_TRIP_PREFERENCE",
  "ADD_CONSTRAINT",
  "REMOVE_CONSTRAINT",
  "OTHER",
] as const;
export type ChangeOperationType = (typeof CHANGE_OPERATION_TYPES)[number];

export const REASON_CATEGORIES = [
  "LOGISTICS",
  "TRAVEL_TIME",
  "OPENING_HOURS",
  "BOOKING",
  "HARD_CONSTRAINT",
  "PRIORITY",
  "PREFERENCE",
  "GROUP_BALANCE",
  "WEATHER",
  "COST",
  "CURRENT_POSITION",
  "OTHER",
] as const;
export type ReasonCategory = (typeof REASON_CATEGORIES)[number];

export const AMBLA_JOB_KINDS = ["BUILD", "REVIEW", "REPLAN"] as const;
export type AmblaJobKind = (typeof AMBLA_JOB_KINDS)[number];

export const AMBLA_JOB_STATUSES = [
  "QUEUED",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
] as const;
export type AmblaJobStatus = (typeof AMBLA_JOB_STATUSES)[number];

export interface AmblaReason {
  readonly category: ReasonCategory;
  readonly summary: string;
}

export interface AmblaEvidence {
  readonly detail: string;
  readonly observedAt?: string;
  readonly source?: string;
}

export interface ChangeOperation {
  readonly itemId?: string;
  readonly payload?: Readonly<Record<string, unknown>>;
  readonly summary: string;
  readonly type: ChangeOperationType;
}

export interface ChangeSet {
  readonly impact: string;
  readonly operations: readonly ChangeOperation[];
  readonly summary: string;
}

export interface ChangeDiff {
  readonly changed: readonly string[];
  readonly impact: string;
  readonly kept: readonly string[];
  readonly uncertainty: readonly string[];
  readonly why: readonly string[];
}

export interface ProposalValidation {
  readonly applicable: boolean;
  readonly issues: readonly string[];
}

export interface AmblaAnswer {
  readonly evidence: readonly AmblaEvidence[];
  readonly kind: "ANSWER";
  readonly summary: string;
}

export interface AmblaInsight {
  readonly evidence: readonly AmblaEvidence[];
  readonly kind: "INSIGHT";
  readonly reasons: readonly AmblaReason[];
  readonly summary: string;
}

export interface AmblaSuggestion {
  readonly action?: string;
  readonly impact?: string;
  readonly kind: "SUGGESTION";
  readonly reasons: readonly AmblaReason[];
  readonly summary: string;
}

export interface AmblaIntentUnderstanding {
  readonly destination?: string;
  readonly endDate?: string;
  readonly kind: "INTENT";
  readonly questions: readonly string[];
  readonly startDate?: string;
  readonly understanding: string;
}

export interface UnusedCandidate {
  readonly reason: string;
  readonly title: string;
}

export interface AmblaBuildResult {
  readonly freeTimeMinutes?: number;
  readonly items: readonly { readonly title: string; readonly type: TripItemType }[];
  readonly kind: "BUILD";
  readonly unused: readonly UnusedCandidate[];
}

export interface AmblaProposedChange {
  readonly changeSet: ChangeSet;
  readonly evidence: readonly AmblaEvidence[];
  readonly kind: "PROPOSED_CHANGE";
  readonly reasons: readonly AmblaReason[];
}

export type AmblaStructuredOutput =
  | AmblaAnswer
  | AmblaBuildResult
  | AmblaInsight
  | AmblaIntentUnderstanding
  | AmblaProposedChange
  | AmblaSuggestion;

export interface AmblaProposal {
  readonly appliedAt?: Date;
  readonly baseRevision: number;
  readonly changeSet: ChangeSet;
  readonly createdAt: Date;
  readonly createdByParticipantId: string;
  readonly dismissedAt?: Date;
  readonly presentedAt?: Date;
  readonly evidence: readonly AmblaEvidence[];
  readonly id: string;
  readonly inverseChangeSet?: ChangeSet;
  readonly reasons: readonly AmblaReason[];
  readonly scope: string;
  readonly scopeId?: string;
  readonly status: AmblaProposalStatus;
  readonly supersededAt?: Date;
  readonly tripId: string;
  readonly undoneAt?: Date;
}

export interface AmblaJob {
  readonly actorParticipantId?: string;
  readonly actorUserId?: string;
  readonly correlationId?: string;
  readonly createdAt: Date;
  readonly errorCategory?: string;
  readonly id: string;
  readonly kind: AmblaJobKind;
  readonly payload: Readonly<Record<string, string>>;
  readonly resultJson?: string;
  readonly retryGuidance?: string;
  readonly status: AmblaJobStatus;
  readonly tripId?: string;
  readonly updatedAt: Date;
}

export interface ReviewIssue {
  readonly code:
    "OVERLAP" | "INFEASIBLE_TRAVEL" | "INTERVAL" | "LOAD" | "ZIGZAG" | "CLOSURE" | "PROTECTED";
  readonly detail: string;
}

export interface TripReview {
  readonly issues: readonly ReviewIssue[];
  readonly manualPlanUnchanged: true;
}

const presentable: readonly AmblaProposalStatus[] = ["DRAFT"];
const dismissable: readonly AmblaProposalStatus[] = ["DRAFT", "PRESENTED"];
const adjustable: readonly AmblaProposalStatus[] = ["DRAFT", "PRESENTED"];
const applicable: readonly AmblaProposalStatus[] = ["PRESENTED"];
const undoable: readonly AmblaProposalStatus[] = ["APPLIED"];

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new InvalidAmblaOutputError();
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new InvalidAmblaOutputError(`Ambla output is missing ${field}.`);
  }
  return value.trim();
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function parseReasons(value: unknown): AmblaReason[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new InvalidAmblaOutputError("Reasons must be a list.");
  }
  return value.map((entry) => {
    const record = asRecord(entry);
    const category = asString(record.category, "reason category");
    if (!REASON_CATEGORIES.includes(category as ReasonCategory)) {
      throw new InvalidAmblaOutputError("A reason category is not supported.");
    }
    return { category: category as ReasonCategory, summary: asString(record.summary, "reason") };
  });
}

function parseEvidence(value: unknown): AmblaEvidence[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new InvalidAmblaOutputError("Evidence must be a list.");
  }
  return value.map((entry) => {
    const record = asRecord(entry);
    const observedAt = asOptionalString(record.observedAt);
    const source = asOptionalString(record.source);
    return {
      detail: asString(record.detail, "evidence"),
      ...(observedAt === undefined ? {} : { observedAt }),
      ...(source === undefined ? {} : { source }),
    };
  });
}

function parseOperations(value: unknown): ChangeOperation[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new InvalidAmblaOutputError("A change set needs operations.");
  }
  return value.map((entry) => {
    const record = asRecord(entry);
    const type = asString(record.type, "operation type");
    if (!CHANGE_OPERATION_TYPES.includes(type as ChangeOperationType)) {
      throw new InvalidAmblaOutputError("An operation type is not supported.");
    }
    const payload =
      record.payload && typeof record.payload === "object" && !Array.isArray(record.payload)
        ? (record.payload as Record<string, unknown>)
        : undefined;
    const itemId = asOptionalString(record.itemId);
    return {
      summary: asString(record.summary, "operation summary"),
      type: type as ChangeOperationType,
      ...(itemId === undefined ? {} : { itemId }),
      ...(payload === undefined ? {} : { payload }),
    };
  });
}

export function parseChangeSet(value: unknown): ChangeSet {
  const record = asRecord(value);
  return {
    impact: asString(record.impact, "impact"),
    operations: parseOperations(record.operations),
    summary: asString(record.summary, "change summary"),
  };
}

export function parseAmblaOutput(value: unknown): AmblaStructuredOutput {
  const record = asRecord(value);
  const kind = asString(record.kind, "kind");
  if (!AMBLA_OUTPUT_KINDS.includes(kind as AmblaOutputKind)) {
    throw new InvalidAmblaOutputError("Ambla output kind is not supported.");
  }
  if (kind === "ANSWER") {
    return {
      evidence: parseEvidence(record.evidence),
      kind,
      summary: asString(record.summary, "summary"),
    };
  }
  if (kind === "INSIGHT") {
    return {
      evidence: parseEvidence(record.evidence),
      kind,
      reasons: parseReasons(record.reasons),
      summary: asString(record.summary, "summary"),
    };
  }
  if (kind === "SUGGESTION") {
    const action = asOptionalString(record.action);
    const impact = asOptionalString(record.impact);
    return {
      kind,
      reasons: parseReasons(record.reasons),
      summary: asString(record.summary, "summary"),
      ...(action === undefined ? {} : { action }),
      ...(impact === undefined ? {} : { impact }),
    };
  }
  if (kind === "INTENT") {
    const destination = asOptionalString(record.destination);
    const endDate = asOptionalString(record.endDate);
    const startDate = asOptionalString(record.startDate);
    return {
      kind,
      questions: Array.isArray(record.questions)
        ? record.questions.flatMap((question) =>
            typeof question === "string" && question.trim() ? [question.trim()] : [],
          )
        : [],
      understanding: asString(record.understanding, "understanding"),
      ...(destination === undefined ? {} : { destination }),
      ...(endDate === undefined ? {} : { endDate }),
      ...(startDate === undefined ? {} : { startDate }),
    };
  }
  if (kind === "BUILD") {
    if (!Array.isArray(record.items)) {
      throw new InvalidAmblaOutputError("A build result needs items.");
    }
    return {
      items: record.items.map((item) => {
        const entry = asRecord(item);
        const type = asString(entry.type, "item type");
        return {
          title: asString(entry.title, "item title"),
          type: type as TripItemType,
        };
      }),
      kind,
      unused: Array.isArray(record.unused)
        ? record.unused.map((entry) => {
            const unused = asRecord(entry);
            return {
              reason: asString(unused.reason, "unused reason"),
              title: asString(unused.title, "unused title"),
            };
          })
        : [],
      ...(typeof record.freeTimeMinutes === "number"
        ? { freeTimeMinutes: record.freeTimeMinutes }
        : {}),
    };
  }
  return {
    changeSet: parseChangeSet(record.changeSet),
    evidence: parseEvidence(record.evidence),
    kind: "PROPOSED_CHANGE",
    reasons: parseReasons(record.reasons),
  };
}

export function createAmblaProposal(input: {
  baseRevision: number;
  changeSet: ChangeSet;
  createdAt: Date;
  createdByParticipantId: string;
  evidence?: readonly AmblaEvidence[];
  id: string;
  reasons?: readonly AmblaReason[];
  scope?: string;
  scopeId?: string;
  tripId: string;
}): AmblaProposal {
  if (input.changeSet.operations.length === 0) {
    throw new InvalidProposalError("A proposal needs a structured change set.");
  }
  return {
    baseRevision: input.baseRevision,
    changeSet: input.changeSet,
    createdAt: input.createdAt,
    createdByParticipantId: input.createdByParticipantId,
    evidence: input.evidence ?? [],
    id: input.id,
    reasons: input.reasons ?? [],
    scope: input.scope ?? "TRIP",
    status: "DRAFT",
    tripId: input.tripId,
    ...(input.scopeId === undefined ? {} : { scopeId: input.scopeId }),
  };
}

export function presentProposal(proposal: AmblaProposal, at: Date): AmblaProposal {
  if (!presentable.includes(proposal.status)) {
    throw new InvalidProposalError("Only a draft proposal can be presented.");
  }
  return { ...proposal, presentedAt: at, status: "PRESENTED" };
}

export function dismissProposal(proposal: AmblaProposal, at: Date): AmblaProposal {
  if (!dismissable.includes(proposal.status)) {
    throw new InvalidProposalError("This proposal can no longer be dismissed.");
  }
  return { ...proposal, dismissedAt: at, status: "DISMISSED" };
}

export function supersedeProposal(proposal: AmblaProposal, at: Date): AmblaProposal {
  if (!adjustable.includes(proposal.status)) {
    throw new InvalidProposalError("This proposal can no longer be adjusted.");
  }
  return { ...proposal, status: "SUPERSEDED", supersededAt: at };
}

export function markProposalApplied(
  proposal: AmblaProposal,
  input: { appliedAt: Date; inverseChangeSet: ChangeSet },
): AmblaProposal {
  if (!applicable.includes(proposal.status)) {
    throw new InvalidProposalError("Apply is only available after a presented proposal.");
  }
  return {
    ...proposal,
    appliedAt: input.appliedAt,
    inverseChangeSet: input.inverseChangeSet,
    status: "APPLIED",
  };
}

export function markProposalUndone(proposal: AmblaProposal, at: Date): AmblaProposal {
  if (!undoable.includes(proposal.status)) {
    throw new InvalidProposalError("Only an applied proposal can be undone.");
  }
  return { ...proposal, status: "UNDONE", undoneAt: at };
}

export function createAmblaJob(input: {
  actorParticipantId?: string;
  actorUserId?: string;
  correlationId?: string;
  createdAt: Date;
  id: string;
  kind: AmblaJobKind;
  payload?: Readonly<Record<string, string>>;
  tripId?: string;
}): AmblaJob {
  return {
    createdAt: input.createdAt,
    id: input.id,
    kind: input.kind,
    payload: input.payload ?? {},
    status: "QUEUED",
    updatedAt: input.createdAt,
    ...(input.actorParticipantId === undefined
      ? {}
      : { actorParticipantId: input.actorParticipantId }),
    ...(input.actorUserId === undefined ? {} : { actorUserId: input.actorUserId }),
    ...(input.correlationId === undefined ? {} : { correlationId: input.correlationId }),
    ...(input.tripId === undefined ? {} : { tripId: input.tripId }),
  };
}

export function transitionAmblaJob(
  job: AmblaJob,
  status: AmblaJobStatus,
  at: Date,
  extras: { errorCategory?: string; resultJson?: string; retryGuidance?: string } = {},
): AmblaJob {
  const allowed: Record<AmblaJobStatus, readonly AmblaJobStatus[]> = {
    CANCELLED: [],
    FAILED: ["QUEUED"],
    QUEUED: ["RUNNING", "CANCELLED"],
    RUNNING: ["SUCCEEDED", "FAILED", "CANCELLED"],
    SUCCEEDED: [],
  };
  if (job.status === status) {
    return job;
  }
  if (!allowed[job.status].includes(status)) {
    throw new InvalidProposalError(`A job cannot move from ${job.status} to ${status}.`);
  }
  return {
    ...job,
    status,
    updatedAt: at,
    ...(extras.errorCategory === undefined ? {} : { errorCategory: extras.errorCategory }),
    ...(extras.resultJson === undefined ? {} : { resultJson: extras.resultJson }),
    ...(extras.retryGuidance === undefined ? {} : { retryGuidance: extras.retryGuidance }),
  };
}

function minutes(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const [hours, mins] = value.split(":").map((part) => Number.parseInt(part, 10));
  if (hours === undefined || mins === undefined || Number.isNaN(hours) || Number.isNaN(mins)) {
    return undefined;
  }
  return hours * 60 + mins;
}

function itemWindow(item: TripItem): { end: number; start: number } | undefined {
  const start = minutes(item.startTime);
  const end =
    minutes(item.endTime) ??
    (start !== undefined ? start + (item.durationMinutes ?? 60) : undefined);
  if (start === undefined || end === undefined) {
    return undefined;
  }
  return { end, start };
}

export function reviewTripPlan(input: {
  bookings?: readonly Booking[];
  constraints?: readonly TravelConstraint[];
  items: readonly TripItem[];
  pace?: PacePreference;
  travelLegs?: readonly TravelLeg[];
}): TripReview {
  const issues: ReviewIssue[] = [];
  const visible = input.items.filter(
    (item) => item.deletedAt === undefined && item.status !== "SKIPPED",
  );
  for (let index = 0; index < visible.length; index += 1) {
    const current = visible[index];
    if (!current) {
      continue;
    }
    const window = itemWindow(current);
    if (!window) {
      continue;
    }
    for (const other of visible.slice(index + 1)) {
      if (other.dayId !== current.dayId) {
        continue;
      }
      const otherWindow = itemWindow(other);
      if (!otherWindow) {
        continue;
      }
      if (window.start < otherWindow.end && otherWindow.start < window.end) {
        issues.push({
          code: "OVERLAP",
          detail: `${current.title} overlaps ${other.title}.`,
        });
      }
      const gap = otherWindow.start - window.end;
      if (gap >= 0 && gap < 15) {
        issues.push({
          code: "INTERVAL",
          detail: `Only ${String(gap)} minutes remain between ${current.title} and ${other.title}.`,
        });
      }
    }
  }
  for (const leg of input.travelLegs ?? []) {
    const origin = visible.find((item) => item.id === leg.originItemId);
    const destination = visible.find((item) => item.id === leg.destinationItemId);
    if (!origin || !destination || !leg.estimate) {
      continue;
    }
    const originEnd = itemWindow(origin)?.end;
    const destinationStart = itemWindow(destination)?.start;
    if (originEnd === undefined || destinationStart === undefined) {
      continue;
    }
    const available = destinationStart - originEnd;
    if (leg.estimate.durationSeconds / 60 > available) {
      issues.push({
        code: "INFEASIBLE_TRAVEL",
        detail: `Travel from ${origin.title} to ${destination.title} does not fit the available time.`,
      });
    }
  }
  const byDay = new Map<string, TripItem[]>();
  for (const item of visible) {
    if (!item.dayId) {
      continue;
    }
    const bucket = byDay.get(item.dayId) ?? [];
    bucket.push(item);
    byDay.set(item.dayId, bucket);
  }
  for (const items of byDay.values()) {
    if (items.length >= 7) {
      issues.push({
        code: "ZIGZAG",
        detail: "This day moves between too many stops.",
      });
    }
    if ((input.pace ?? "BALANCED") === "RELAXED" && items.length >= 5) {
      issues.push({
        code: "LOAD",
        detail: "This day is denser than a relaxed pace allows.",
      });
    }
  }
  for (const constraint of input.constraints ?? []) {
    if (constraint.type !== "earliest_start") {
      continue;
    }
    const earliest = minutes(constraint.value);
    if (earliest === undefined) {
      continue;
    }
    for (const item of visible) {
      const start = minutes(item.startTime);
      if (start !== undefined && start < earliest) {
        issues.push({
          code: "CLOSURE",
          detail: `${item.title} starts before the ${constraint.value} constraint.`,
        });
      }
    }
  }
  for (const booking of input.bookings ?? []) {
    if (booking.status !== "CONFIRMED") {
      continue;
    }
    for (const component of booking.components) {
      if (!component.tripItemId) {
        continue;
      }
      const item = visible.find((entry) => entry.id === component.tripItemId);
      if (item?.status === "SKIPPED" || item?.deletedAt) {
        issues.push({
          code: "PROTECTED",
          detail: "A confirmed booking would leave the official plan.",
        });
      }
    }
  }
  return { issues, manualPlanUnchanged: true };
}

function payloadString(
  payload: Readonly<Record<string, unknown>> | undefined,
  key: string,
): string | undefined {
  const value = payload?.[key];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function payloadNumber(
  payload: Readonly<Record<string, unknown>> | undefined,
  key: string,
): number | undefined {
  const value = payload?.[key];
  return typeof value === "number" ? value : undefined;
}

export function validateChangeSet(input: {
  bookings?: readonly Booking[];
  changeSet: ChangeSet;
  items: readonly TripItem[];
  trip: Trip;
}): ProposalValidation {
  const issues: string[] = [];
  const items = new Map(input.items.map((item) => [item.id, item]));
  for (const operation of input.changeSet.operations) {
    if (
      operation.type === "ADD_ROUTE_STOP" ||
      operation.type === "REMOVE_ROUTE_STOP" ||
      operation.type === "REPLACE_ROUTE_STOP" ||
      operation.type === "UPDATE_ROUTE_PLAN"
    ) {
      issues.push("Route plan changes are not available yet.");
      continue;
    }
    if (operation.type === "ADD_ITEM") {
      continue;
    }
    if (!operation.itemId) {
      issues.push(`${operation.summary} does not name an itinerary item.`);
      continue;
    }
    const item = items.get(operation.itemId);
    if (!item) {
      issues.push(`${operation.summary} targets a missing itinerary item.`);
      continue;
    }
    const linkedBooking = (input.bookings ?? []).find(
      (booking) =>
        booking.status === "CONFIRMED" &&
        booking.components.some((component) => component.tripItemId === item.id),
    );
    if (operation.type === "REMOVE_FROM_PLAN" && linkedBooking) {
      issues.push(`Confirmed booking ${item.title} cannot be removed silently.`);
    }
    if (operation.type === "UPDATE_SCHEDULE" || operation.type === "UPDATE_ITEM") {
      const startTime = payloadString(operation.payload, "startTime");
      const endTime = payloadString(operation.payload, "endTime");
      const scheduledDate = payloadString(operation.payload, "scheduledDate");
      if (
        startTime &&
        startTime !== item.startTime &&
        isDimensionFixed(item.flexibility, "startTime")
      ) {
        issues.push(`The start time for ${item.title} is fixed.`);
      }
      if (endTime && endTime !== item.endTime && isDimensionFixed(item.flexibility, "endTime")) {
        issues.push(`The end time for ${item.title} is fixed.`);
      }
      if (
        scheduledDate &&
        scheduledDate !== item.scheduledDate &&
        isDimensionFixed(item.flexibility, "date")
      ) {
        issues.push(`The date for ${item.title} is fixed.`);
      }
      if (linkedBooking && (startTime || endTime || scheduledDate)) {
        issues.push(`Changing ${item.title} would affect a confirmed booking representation.`);
      }
    }
  }
  return { applicable: issues.length === 0, issues };
}

export function projectChangeDiff(input: {
  changeSet: ChangeSet;
  items: readonly TripItem[];
  reasons?: readonly AmblaReason[];
  uncertainty?: readonly string[];
}): ChangeDiff {
  const affected = new Set(
    input.changeSet.operations.flatMap((operation) => (operation.itemId ? [operation.itemId] : [])),
  );
  const kept = input.items
    .filter((item) => item.deletedAt === undefined && !affected.has(item.id))
    .map((item) => item.title);
  return {
    changed: input.changeSet.operations.map((operation) => operation.summary),
    impact: input.changeSet.impact,
    kept,
    uncertainty: input.uncertainty ?? [],
    why: (input.reasons ?? []).map((reason) => reason.summary),
  };
}

export function applyChangeSetToItems(input: {
  actorParticipantId: string;
  at: Date;
  changeSet: ChangeSet;
  items: readonly TripItem[];
  tripId: string;
}): TripItem[] {
  const next = [...input.items];
  for (const operation of input.changeSet.operations) {
    if (operation.type === "ADD_ITEM") {
      const title = payloadString(operation.payload, "title") ?? operation.summary;
      const type = (payloadString(operation.payload, "type") ?? "CUSTOM") as TripItemType;
      const dayId = payloadString(operation.payload, "dayId");
      const durationMinutes = payloadNumber(operation.payload, "durationMinutes");
      const endTime = payloadString(operation.payload, "endTime");
      const startTime = payloadString(operation.payload, "startTime");
      next.push(
        createTripItem({
          createdAt: input.at,
          createdByParticipantId: input.actorParticipantId,
          id: payloadString(operation.payload, "id") ?? `${input.tripId}-ambla-item`,
          position: payloadNumber(operation.payload, "position") ?? next.length,
          title,
          tripId: input.tripId,
          type,
          ...(dayId === undefined ? {} : { dayId }),
          ...(durationMinutes === undefined ? {} : { durationMinutes }),
          ...(endTime === undefined ? {} : { endTime }),
          ...(startTime === undefined ? {} : { startTime }),
        }),
      );
      continue;
    }
    const index = next.findIndex((item) => item.id === operation.itemId);
    const current = index === -1 ? undefined : next[index];
    if (!current) {
      continue;
    }
    if (operation.type === "REMOVE_FROM_PLAN") {
      next[index] = sendTripItemToIdeas(current, input.at);
      continue;
    }
    if (operation.type === "MOVE_ITEM") {
      next[index] = updateTripItemDetails(
        current,
        {
          dayId: payloadString(operation.payload, "dayId") ?? null,
        },
        input.at,
      );
      continue;
    }
    if (operation.type === "UPDATE_SCHEDULE" || operation.type === "UPDATE_ITEM") {
      const title = payloadString(operation.payload, "title");
      const startTime = payloadString(operation.payload, "startTime");
      const endTime = payloadString(operation.payload, "endTime");
      const durationMinutes = payloadNumber(operation.payload, "durationMinutes");
      const scheduledDate = payloadString(operation.payload, "scheduledDate");
      next[index] = updateTripItemDetails(
        current,
        {
          ...(title === undefined ? {} : { title }),
          ...(startTime === undefined ? {} : { startTime }),
          ...(endTime === undefined ? {} : { endTime }),
          ...(durationMinutes === undefined ? {} : { durationMinutes }),
          ...(scheduledDate === undefined ? {} : { scheduledDate }),
        },
        input.at,
      );
      continue;
    }
    if (operation.type === "UPDATE_FLEXIBILITY") {
      next[index] = updateTripItemDetails(
        current,
        {
          flexibility: {
            ...(payloadString(operation.payload, "date") === undefined
              ? {}
              : { date: payloadString(operation.payload, "date") as FlexibilityProfile["date"] }),
            ...(payloadString(operation.payload, "startTime") === undefined
              ? {}
              : {
                  startTime: payloadString(
                    operation.payload,
                    "startTime",
                  ) as FlexibilityProfile["startTime"],
                }),
          },
        },
        input.at,
      );
    }
  }
  return next;
}

export function invertChangeSet(input: {
  changeSet: ChangeSet;
  items: readonly TripItem[];
}): ChangeSet {
  const byId = new Map(input.items.map((item) => [item.id, item]));
  const operations: ChangeOperation[] = [];
  for (const operation of [...input.changeSet.operations].reverse()) {
    if (operation.type === "ADD_ITEM") {
      const id = payloadString(operation.payload, "id");
      if (id) {
        operations.push({
          itemId: id,
          summary: `Remove ${payloadString(operation.payload, "title") ?? "added stop"}`,
          type: "REMOVE_FROM_PLAN",
        });
      }
      continue;
    }
    const item = operation.itemId ? byId.get(operation.itemId) : undefined;
    if (!item) {
      continue;
    }
    const payload: Record<string, unknown> = { title: item.title, type: item.type };
    if (item.dayId !== undefined) {
      payload.dayId = item.dayId;
    }
    if (item.durationMinutes !== undefined) {
      payload.durationMinutes = item.durationMinutes;
    }
    if (item.endTime !== undefined) {
      payload.endTime = item.endTime;
    }
    if (item.scheduledDate !== undefined) {
      payload.scheduledDate = item.scheduledDate;
    }
    if (item.startTime !== undefined) {
      payload.startTime = item.startTime;
    }
    operations.push({
      itemId: item.id,
      payload,
      summary:
        operation.type === "REMOVE_FROM_PLAN"
          ? `Restore ${item.title} to the plan`
          : `Restore ${item.title}`,
      type: "UPDATE_ITEM",
    });
  }
  return {
    impact: "Restores the previous official plan.",
    operations,
    summary: `Undo: ${input.changeSet.summary}`,
  };
}

export function understandTripIntent(text: string): AmblaIntentUnderstanding {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    throw new InvalidAmblaOutputError("Describe the trip before Ambla can plan.");
  }
  const destinationMatch = trimmed.match(
    /\b(?:in|to|around)\s+([A-Z][\p{L}'-]+(?:\s+[A-Z][\p{L}'-]+)*)/u,
  );
  const dateMatch = trimmed.match(/(\d{4}-\d{2}-\d{2})(?:\s*(?:to|-)\s*(\d{4}-\d{2}-\d{2}))?/);
  const questions: string[] = [];
  const destination = destinationMatch?.[1];
  const startDate = dateMatch?.[1];
  const endDate = dateMatch?.[2];
  if (!destination) {
    questions.push("Which city or region is this trip for?");
  }
  if (!dateMatch) {
    questions.push("Are the dates still open, or do you already have travel days?");
  }
  return {
    kind: "INTENT",
    questions,
    understanding: destination
      ? `Plan a trip focused on ${destination}${startDate ? `, starting ${startDate}` : ""}.`
      : trimmed,
    ...(destination === undefined ? {} : { destination }),
    ...(startDate === undefined ? {} : { startDate }),
    ...(endDate === undefined ? {} : { endDate }),
  };
}
