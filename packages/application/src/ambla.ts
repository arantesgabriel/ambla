import {
  applyChangeSetToItems,
  createAmblaJob,
  createAmblaProposal,
  createOpaqueId,
  dismissProposal,
  invertChangeSet,
  markProposalApplied,
  markProposalUndone,
  parseAmblaOutput,
  presentProposal,
  projectChangeDiff,
  reviewTripPlan,
  supersedeProposal,
  transitionAmblaJob,
  understandTripIntent,
  validateChangeSet,
  type AmblaJob,
  type AmblaProposal,
  type AmblaStructuredOutput,
  type ChangeDiff,
  type TripReview,
} from "@ambla/domain";
import type {
  AmblaModelProvider,
  AmblaUsageTelemetry as ProviderTelemetry,
} from "./provider-ports.js";

import { assembleRelevantAmblaContext, contextInstructions } from "./ambla-context.js";
import type { TripWorkspace } from "./trip-workspace.js";

export type AmblaAskStatus = "ready" | "unavailable" | "invalid";

export interface AmblaAskResult {
  readonly detail?: string;
  readonly output?: AmblaStructuredOutput;
  readonly status: AmblaAskStatus;
  readonly telemetry?: Omit<ProviderTelemetry, "structuredOutputValid"> & {
    readonly structuredOutputValid: boolean;
  };
}

export function toSafeTelemetry(
  telemetry: ProviderTelemetry,
  structuredOutputValid: boolean,
  errorCategory?: string,
): NonNullable<AmblaAskResult["telemetry"]> {
  return {
    capability: telemetry.capability,
    latencyMs: telemetry.latencyMs,
    model: telemetry.model,
    provider: telemetry.provider,
    structuredOutputValid,
    ...(telemetry.inputTokens === undefined ? {} : { inputTokens: telemetry.inputTokens }),
    ...(telemetry.outputTokens === undefined ? {} : { outputTokens: telemetry.outputTokens }),
    ...(errorCategory === undefined ? {} : { errorCategory }),
  };
}

export async function completeStructuredAmbla(input: {
  capability: Parameters<AmblaModelProvider["complete"]>[0]["capability"];
  instructions: string;
  model?: AmblaModelProvider;
  schemaName: string;
}): Promise<AmblaAskResult> {
  if (!input.model) {
    return {
      detail: "Ambla is unavailable. Continue planning manually.",
      status: "unavailable",
    };
  }
  try {
    const completed = await input.model.complete({
      capability: input.capability,
      instructions: input.instructions,
      schemaName: input.schemaName,
    });
    try {
      const output = parseAmblaOutput(completed.output);
      return {
        output,
        status: "ready",
        telemetry: toSafeTelemetry(completed.telemetry, true),
      };
    } catch {
      return {
        detail: "Ambla returned a result that cannot be used.",
        status: "invalid",
        telemetry: toSafeTelemetry(completed.telemetry, false, "invalid_output"),
      };
    }
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "";
    if (errorName === "PrivacyPolicyError" || errorName === "ProviderUnavailableError") {
      const privacyFailure = errorName === "PrivacyPolicyError";
      return {
        detail:
          privacyFailure && error instanceof Error
            ? error.message
            : "Ambla is unavailable. Continue planning manually.",
        status: "unavailable",
        telemetry: {
          capability: input.capability,
          errorCategory: privacyFailure ? "privacy" : "unavailable",
          latencyMs: 0,
          model: "none",
          provider: "none",
          structuredOutputValid: false,
        },
      };
    }
    throw error;
  }
}

export function planIntentFromText(text: string): ReturnType<typeof understandTripIntent> {
  return understandTripIntent(text);
}

export async function loadAmblaTripFacts(workspace: TripWorkspace, tripId: string) {
  const [trip, days, items, bookings, constraints, priorities, participants, travelLegs, profile] =
    await Promise.all([
      workspace.findTrip(tripId),
      workspace.listDays(tripId),
      workspace.listItems(tripId),
      workspace.listBookings(tripId),
      workspace.listConstraints(tripId),
      workspace.listPriorities(tripId),
      workspace.listParticipants(tripId),
      workspace.listTravelLegs(tripId),
      workspace.findTripProfile(tripId),
    ]);
  if (!trip) {
    return undefined;
  }
  return {
    bookings,
    constraints,
    context: assembleRelevantAmblaContext({
      bookings,
      constraints,
      days,
      items,
      participants,
      priorities,
      travelLegs,
      trip,
      ...(profile ? { profile } : {}),
    }),
    days,
    items,
    participants,
    travelLegs,
    trip,
    ...(profile ? { profile } : {}),
  };
}

export function reviewLoadedTrip(
  facts: NonNullable<Awaited<ReturnType<typeof loadAmblaTripFacts>>>,
): TripReview {
  return reviewTripPlan({
    bookings: facts.bookings,
    constraints: facts.constraints,
    items: facts.items,
    travelLegs: facts.travelLegs,
    ...(facts.profile?.pace === undefined ? {} : { pace: facts.profile.pace }),
  });
}

export function previewProposal(input: {
  items: Parameters<typeof projectChangeDiff>[0]["items"];
  proposal: AmblaProposal;
}): ChangeDiff {
  return projectChangeDiff({
    changeSet: input.proposal.changeSet,
    items: input.items,
    reasons: input.proposal.reasons,
  });
}

export function applyProposalItems(input: {
  actorParticipantId: string;
  at: Date;
  bookings?: Parameters<typeof validateChangeSet>[0]["bookings"];
  proposal: AmblaProposal;
  items: Parameters<typeof applyChangeSetToItems>[0]["items"];
}) {
  const validation = validateChangeSet({
    changeSet: input.proposal.changeSet,
    items: input.items,
    trip: {
      administrativeState: "OPEN",
      createdAt: input.at,
      defaultCurrency: "USD",
      id: input.proposal.tripId,
      name: "trip",
      ownerParticipantId: input.actorParticipantId,
      revision: input.proposal.baseRevision,
      updatedAt: input.at,
    },
    ...(input.bookings === undefined ? {} : { bookings: input.bookings }),
  });
  if (!validation.applicable) {
    return {
      items: input.items,
      inverse: invertChangeSet({ changeSet: input.proposal.changeSet, items: input.items }),
      validation,
    };
  }
  const inverse = invertChangeSet({
    changeSet: input.proposal.changeSet,
    items: input.items,
  });
  return {
    items: applyChangeSetToItems({
      actorParticipantId: input.actorParticipantId,
      at: input.at,
      changeSet: input.proposal.changeSet,
      items: input.items,
      tripId: input.proposal.tripId,
    }),
    inverse,
    validation,
  };
}

export function createDraftProposalFromOutput(input: {
  at: Date;
  baseRevision: number;
  createdByParticipantId: string;
  output: AmblaStructuredOutput;
  tripId: string;
}): AmblaProposal {
  if (input.output.kind !== "PROPOSED_CHANGE") {
    throw new Error("Only a proposed change can become a proposal.");
  }
  return createAmblaProposal({
    baseRevision: input.baseRevision,
    changeSet: input.output.changeSet,
    createdAt: input.at,
    createdByParticipantId: input.createdByParticipantId,
    evidence: input.output.evidence,
    id: createOpaqueId(input.at.getTime()),
    reasons: input.output.reasons,
    tripId: input.tripId,
  });
}

export function presentLoadedProposal(proposal: AmblaProposal, at: Date): AmblaProposal {
  return presentProposal(proposal, at);
}

export function dismissLoadedProposal(proposal: AmblaProposal, at: Date): AmblaProposal {
  return dismissProposal(proposal, at);
}

export function adjustLoadedProposal(input: {
  at: Date;
  createdByParticipantId: string;
  output: AmblaStructuredOutput;
  previous: AmblaProposal;
}): { next: AmblaProposal; previous: AmblaProposal } {
  return {
    next: createDraftProposalFromOutput({
      at: input.at,
      baseRevision: input.previous.baseRevision,
      createdByParticipantId: input.createdByParticipantId,
      output: input.output,
      tripId: input.previous.tripId,
    }),
    previous: supersedeProposal(input.previous, input.at),
  };
}

export function markAppliedProposal(
  proposal: AmblaProposal,
  inverse: AmblaProposal["inverseChangeSet"],
  at: Date,
): AmblaProposal {
  if (!inverse) {
    throw new Error("An applied proposal needs an inverse change set.");
  }
  return markProposalApplied(proposal, { appliedAt: at, inverseChangeSet: inverse });
}

export function markUndoneProposal(proposal: AmblaProposal, at: Date): AmblaProposal {
  return markProposalUndone(proposal, at);
}

export function enqueueComplexJob(input: {
  at: Date;
  actorParticipantId?: string;
  actorUserId?: string;
  correlationId?: string;
  kind: AmblaJob["kind"];
  payload?: Readonly<Record<string, string>>;
  tripId?: string;
}): AmblaJob {
  return createAmblaJob({
    createdAt: input.at,
    id: createOpaqueId(input.at.getTime()),
    kind: input.kind,
    ...(input.actorParticipantId === undefined
      ? {}
      : { actorParticipantId: input.actorParticipantId }),
    ...(input.actorUserId === undefined ? {} : { actorUserId: input.actorUserId }),
    ...(input.correlationId === undefined ? {} : { correlationId: input.correlationId }),
    ...(input.payload === undefined ? {} : { payload: input.payload }),
    ...(input.tripId === undefined ? {} : { tripId: input.tripId }),
  });
}

export function beginJob(job: AmblaJob, at: Date): AmblaJob {
  if (job.status === "SUCCEEDED" || job.status === "RUNNING") {
    return job;
  }
  return transitionAmblaJob(job, "RUNNING", at);
}

export function finishJob(job: AmblaJob, at: Date, resultJson: string): AmblaJob {
  if (job.status === "SUCCEEDED") {
    return job;
  }
  const running = job.status === "RUNNING" ? job : transitionAmblaJob(job, "RUNNING", at);
  return transitionAmblaJob(running, "SUCCEEDED", at, { resultJson });
}

export function failJob(job: AmblaJob, at: Date, retryGuidance: string): AmblaJob {
  if (job.status === "SUCCEEDED") {
    return job;
  }
  const running = job.status === "RUNNING" ? job : transitionAmblaJob(job, "RUNNING", at);
  return transitionAmblaJob(running, "FAILED", at, {
    errorCategory: "recoverable",
    retryGuidance,
  });
}

export { contextInstructions };
