// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";

import { GlobalShell } from "@ambla/ui";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchExperienceContext,
  completeContextualOnboarding,
  navigateToIdentityRecovery,
  signOutCurrentGuestDevice,
  signOutRegisteredUser,
  readEntryIntent,
} from "../lib/auth";
import { OfflineRoot } from "./offline-root";

vi.mock("../lib/auth", () => ({
  completeContextualOnboarding: vi.fn(),
  fetchExperienceContext: vi.fn(),
  navigateToIdentityRecovery: vi.fn(),
  readEntryIntent: vi.fn(),
  signOutCurrentGuestDevice: vi.fn(),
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
  vi.mocked(signOutCurrentGuestDevice).mockResolvedValue(true);
  vi.mocked(readEntryIntent).mockReturnValue("return-to-product");
  vi.mocked(completeContextualOnboarding).mockResolvedValue(true);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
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
        <GlobalShell>
          <main>Trips</main>
        </GlobalShell>
      </OfflineRoot>,
    );

    const [button] = await screen.findAllByRole("button", { name: "Sign out" });
    expect(button).toBeDefined();
    await userEvent.setup().click(button!);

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

  it("offers device-scoped logout to a Guest without showing Registered copy", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROGRESSIVE_IDENTITY", "true");
    vi.mocked(fetchExperienceContext).mockResolvedValue({
      actor: { guestIdentityId: "guest-1", kind: "guest" },
      capabilities: [],
      destination: "/trips/trip-1",
      onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
      registration: "GUEST",
    });
    render(
      <OfflineRoot>
        <GlobalShell>
          <main>Trip</main>
        </GlobalShell>
      </OfflineRoot>,
    );

    const [guestSignOut] = await screen.findAllByRole("button", { name: "Sign out of this device" });
    expect(guestSignOut).toBeDefined();
    await userEvent.setup().click(guestSignOut!);

    expect(signOutCurrentGuestDevice).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("shows only the contextual delta and persists explicit continuation", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROGRESSIVE_IDENTITY", "true");
    vi.mocked(readEntryIntent).mockReturnValue("accept-invite");
    vi.mocked(fetchExperienceContext).mockResolvedValue({
      actor: { guestIdentityId: "guest-1", kind: "guest" },
      capabilities: [],
      destination: "/trips/trip-1",
      onboarding: {
        completedVersion: 1,
        currentVersion: 1,
        required: true,
        requiredSteps: ["shared-trip-basics"],
      },
      registration: "GUEST",
    });
    render(
      <OfflineRoot>
        <main>Trip</main>
      </OfflineRoot>,
    );

    const heading = await screen.findByRole("heading", { name: "Plan together, in the same trip" });
    expect(heading).toHaveFocus();
    expect(screen.queryByText(/one recoverable guest-created/i)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Continue to trip" }));

    await waitFor(() =>
      expect(completeContextualOnboarding).toHaveBeenCalledWith("accept-invite", 1),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
