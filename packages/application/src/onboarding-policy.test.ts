import { describe, expect, it } from "vitest";

import { completeOnboardingProgress, resolveOnboarding } from "./onboarding-policy.js";

describe("OnboardingPolicy", () => {
  it("returns contextual first-experience steps without requesting location", () => {
    expect(resolveOnboarding({ intent: "plan-trip" })).toMatchObject({
      currentVersion: 1,
      required: true,
      requiredSteps: ["identity-continuity", "guest-trip-basics"],
    });
    expect(resolveOnboarding({ intent: "accept-invite" }).requiredSteps).toEqual([
      "identity-continuity",
      "shared-trip-basics",
    ]);
    expect(resolveOnboarding({ intent: "plan-trip" }).requiredSteps).not.toContain("location");
  });

  it("runs only the intent delta after a completed common version", () => {
    const planProgress = completeOnboardingProgress(undefined, "plan-trip", 1, new Date(0));

    expect(resolveOnboarding({ intent: "plan-trip", progress: planProgress }).required).toBe(false);
    expect(
      resolveOnboarding({ intent: "accept-invite", progress: planProgress }).requiredSteps,
    ).toEqual(["shared-trip-basics"]);
  });

  it("completes monotonically and keeps all completed intent deltas", () => {
    const first = completeOnboardingProgress(undefined, "plan-trip", 1, new Date(0));
    const second = completeOnboardingProgress(first, "accept-invite", 1, new Date(1));
    const replay = completeOnboardingProgress(second, "plan-trip", 1, new Date(2));

    expect(replay).toEqual(second);
    expect(second.completedIntents).toEqual(["plan-trip", "accept-invite"]);
    expect(second.completedVersion).toBe(1);
  });
});
