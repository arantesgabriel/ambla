export const ENTRY_INTENTS = ["plan-trip", "accept-invite", "return-to-product"] as const;
export type EntryIntent = (typeof ENTRY_INTENTS)[number];

export interface OnboardingProgress {
  readonly completedAt: Date;
  readonly completedIntents: readonly EntryIntent[];
  readonly completedVersion: number;
}
