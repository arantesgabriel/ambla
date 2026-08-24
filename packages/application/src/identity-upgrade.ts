export interface IdentityUpgradeParticipantResult {
  readonly participantId: string;
  readonly revision: number;
  readonly tripId: string;
}

export interface IdentityUpgradeResult {
  readonly guestIdentityId: string;
  readonly outcome: "upgraded" | "already-upgraded";
  readonly participants: readonly IdentityUpgradeParticipantResult[];
  readonly upgradedAt: Date;
  readonly userId: string;
  readonly continuation?: {
    readonly action: "CREATE_TRIP";
    readonly destination: string;
    readonly entryIntentId: string;
    readonly tripId: string;
  };
}

export interface IdentityUpgradeInput {
  readonly guestIdentityId: string;
  readonly guestSessionId: string;
  readonly idempotencyKey: string;
  readonly userId: string;
  /** Hash of the active GuestSession token, used only to bind a resumable EntryIntent. */
  readonly entryIntentBindingHash?: string;
}

/**
 * Persistence seam for the indivisible identity-scoped mutation. Implementations must validate
 * the Guest credential and commit every affected participant, Trip and session atomically.
 */
export interface IdentityUpgradePort {
  upgrade(input: IdentityUpgradeInput): Promise<IdentityUpgradeResult>;
}

export function createIdentityUpgrade(options: {
  readonly onCommitted?: (signal: {
    readonly revision: number;
    readonly tripId: string;
  }) => Promise<void> | void;
  readonly port: IdentityUpgradePort;
}) {
  return async function identityUpgrade(
    input: IdentityUpgradeInput,
  ): Promise<IdentityUpgradeResult> {
    const result = await options.port.upgrade(input);
    if (result.outcome === "upgraded") {
      for (const participant of result.participants) {
        try {
          await options.onCommitted?.({
            revision: participant.revision,
            tripId: participant.tripId,
          });
        } catch {
          // PostgreSQL invalidation is committed transactionally; telemetry must not turn a
          // successful identity upgrade into a retry-visible failure.
        }
      }
    }
    return result;
  };
}
