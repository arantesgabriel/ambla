import { DomainError } from "./errors.js";

export const ITEM_PRIORITY_LEVELS = ["MUST_SEE", "INTERESTED", "IF_TIME"] as const;
export type ItemPriorityLevel = (typeof ITEM_PRIORITY_LEVELS)[number];

export const ITEM_PRIORITY_LABELS: Record<ItemPriorityLevel, string> = {
  IF_TIME: "If there's time",
  INTERESTED: "Interested",
  MUST_SEE: "Must see",
};

export interface ParticipantItemPriority {
  readonly level: ItemPriorityLevel;
  readonly tripItemId: string;
  readonly tripParticipantId: string;
}

export interface GroupPriorityAttribution {
  readonly displayName: string;
  readonly level: ItemPriorityLevel;
  readonly tripParticipantId: string;
}

export interface GroupItemPriorityProjection {
  readonly attributions: readonly GroupPriorityAttribution[];
  readonly disagreement: boolean;
  readonly tripItemId: string;
}

export function setParticipantItemPriority(input: {
  level: ItemPriorityLevel;
  tripItemId: string;
  tripParticipantId: string;
}): ParticipantItemPriority {
  if (!ITEM_PRIORITY_LEVELS.includes(input.level)) {
    throw new DomainError("Unknown item priority.");
  }
  return {
    level: input.level,
    tripItemId: input.tripItemId,
    tripParticipantId: input.tripParticipantId,
  };
}

export function projectGroupItemPriority(input: {
  itemId: string;
  participants: ReadonlyArray<{ displayName: string; id: string }>;
  priorities: readonly ParticipantItemPriority[];
}): GroupItemPriorityProjection {
  const attributions = input.priorities
    .filter((priority) => priority.tripItemId === input.itemId)
    .map((priority) => {
      const participant = input.participants.find(
        (entry) => entry.id === priority.tripParticipantId,
      );
      return {
        displayName: participant?.displayName ?? "Traveler",
        level: priority.level,
        tripParticipantId: priority.tripParticipantId,
      };
    });
  const levels = new Set(attributions.map((entry) => entry.level));
  return {
    attributions,
    disagreement: levels.size > 1,
    tripItemId: input.itemId,
  };
}
