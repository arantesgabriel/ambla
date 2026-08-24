import type { EntryIntent, OnboardingProgress } from "@ambla/domain";

export { ENTRY_INTENTS, type EntryIntent, type OnboardingProgress } from "@ambla/domain";

export const CURRENT_ONBOARDING_VERSION = 1;

const INTENT_STEPS: Record<EntryIntent, readonly string[]> = {
  "accept-invite": ["shared-trip-basics"],
  "plan-trip": ["guest-trip-basics"],
  "return-to-product": [],
};

export function resolveOnboarding(input: {
  readonly intent: EntryIntent;
  readonly progress?: OnboardingProgress;
}) {
  const completedVersion = input.progress?.completedVersion ?? 0;
  const completedIntent = input.progress?.completedIntents.includes(input.intent) ?? false;
  const requiredSteps = [
    ...(completedVersion < CURRENT_ONBOARDING_VERSION ? ["identity-continuity"] : []),
    ...(completedIntent ? [] : INTENT_STEPS[input.intent]),
  ];
  return {
    currentVersion: CURRENT_ONBOARDING_VERSION,
    ...(input.progress ? { completedVersion: input.progress.completedVersion } : {}),
    required: requiredSteps.length > 0,
    requiredSteps,
  };
}

export function completeOnboardingProgress(
  progress: OnboardingProgress | undefined,
  intent: EntryIntent,
  version: number,
  completedAt: Date,
): OnboardingProgress {
  if (version !== CURRENT_ONBOARDING_VERSION) {
    throw new Error("Only the current onboarding version can be completed.");
  }
  if (
    progress &&
    progress.completedVersion >= version &&
    progress.completedIntents.includes(intent)
  ) {
    return progress;
  }
  return {
    completedAt,
    completedIntents: [...new Set([...(progress?.completedIntents ?? []), intent])],
    completedVersion: Math.max(progress?.completedVersion ?? 0, version),
  };
}
