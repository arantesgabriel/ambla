export const EXECUTION_SOURCES = ["MANUAL", "AMBLA", "SYSTEM"] as const;
export type ExecutionSource = (typeof EXECUTION_SOURCES)[number];

export interface ChangeRecord {
  readonly actorParticipantId: string;
  readonly createdAt: Date;
  readonly executionSource: ExecutionSource;
  readonly id: string;
  readonly revision: number;
  readonly summary: string;
  readonly tripId: string;
}

export function createChangeRecord(input: {
  actorParticipantId: string;
  createdAt: Date;
  executionSource?: ExecutionSource;
  id: string;
  revision: number;
  summary: string;
  tripId: string;
}): ChangeRecord {
  return {
    actorParticipantId: input.actorParticipantId,
    createdAt: input.createdAt,
    executionSource: input.executionSource ?? "MANUAL",
    id: input.id,
    revision: input.revision,
    summary: input.summary,
    tripId: input.tripId,
  };
}

export interface TripInvalidation {
  readonly revision: number;
  readonly tripId: string;
}

export function createTripInvalidation(input: {
  revision: number;
  tripId: string;
}): TripInvalidation {
  return { revision: input.revision, tripId: input.tripId };
}
