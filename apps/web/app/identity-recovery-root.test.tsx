// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchExperienceContext,
  navigateToIdentityRecovery,
  signOutRegisteredUser,
} from "../lib/auth";
import { OfflineRoot } from "./offline-root";

vi.mock("../lib/auth", () => ({
  fetchExperienceContext: vi.fn(),
  navigateToIdentityRecovery: vi.fn(),
  signOutRegisteredUser: vi.fn(),
}));

beforeEach(() => {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value: true });
  Object.defineProperty(window.navigator, "serviceWorker", {
    configurable: true,
    value: { register: vi.fn() },
  });
  vi.mocked(fetchExperienceContext).mockResolvedValue({
    actor: { kind: "visitor" },
    capabilities: [],
    destination: "/home",
    onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
    registration: "VISITOR",
  });
  vi.mocked(signOutRegisteredUser).mockResolvedValue(true);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("identity recovery root", () => {
  it("offers an accessible logout only to a Registered User", async () => {
    vi.mocked(fetchExperienceContext).mockResolvedValue({
      actor: {
        kind: "user",
        user: {
          createdAt: "2026-08-23T12:00:00.000Z",
          displayName: "Ana",
          id: "user-1",
        },
      },
      capabilities: [],
      destination: "/home",
      onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
      registration: "REGISTERED",
    });
    render(
      <OfflineRoot>
        <main>Trips</main>
      </OfflineRoot>,
    );

    const button = await screen.findByRole("button", { name: "Sign out" });
    await userEvent.setup().click(button);

    expect(signOutRegisteredUser).toHaveBeenCalledOnce();
  });

  it("routes one identity-loss event through the sanitized recovery seam", async () => {
    render(
      <OfflineRoot>
        <main>Trip</main>
      </OfflineRoot>,
    );

    window.dispatchEvent(
      new CustomEvent("ambla:identity-lost", {
        detail: { cause: "unauthenticated", returnTo: "/trips/trip-1?day=2" },
      }),
    );

    await waitFor(() =>
      expect(navigateToIdentityRecovery).toHaveBeenCalledWith("/trips/trip-1?day=2"),
    );
  });
});
