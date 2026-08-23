// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { afterEach, describe, expect, it } from "vitest";

import {
  BookingArtifact,
  CollaborationArtifact,
  JourneyArtifact,
  SuggestionArtifact,
  TimelineArtifact,
  TodayArtifact,
} from "./components/artifacts";
import { PublicShell } from "./components/public-shell";
import { inviteErrorCopy } from "./join/invite-error";

async function expectNoAccessibilityViolations(container: HTMLElement): Promise<void> {
  const results = await axe(container, {
    rules: {
      "color-contrast": { enabled: false },
      "landmark-unique": { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

afterEach(cleanup);

describe("public experience shell", () => {
  it("gives anonymous visitors public navigation, not product navigation", async () => {
    const { container } = render(
      <PublicShell>
        <h1>Landing</h1>
      </PublicShell>,
    );

    const nav = screen.getByRole("navigation", { name: "Public navigation" });
    expect(nav).toBeVisible();
    expect(within(nav).getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(within(nav).getByRole("link", { name: "Plan a trip" })).toHaveAttribute(
      "href",
      "/trips/new",
    );
    // Product navigation must not leak into the public shell.
    expect(screen.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Trips" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "New Trip" })).not.toBeInTheDocument();

    const footer = screen.getByRole("navigation", { name: "Footer" });
    expect(footer).toBeVisible();
    await expectNoAccessibilityViolations(container);
  });
});

describe("public product artifacts", () => {
  it("keeps real domain language: fixed, flexible, estimated, confirmed", async () => {
    const { container } = render(
      <div>
        <TimelineArtifact active />
        <BookingArtifact />
        <TodayArtifact advanced={false} />
        <SuggestionArtifact proposed />
        <CollaborationArtifact arrived />
        <JourneyArtifact />
      </div>,
    );

    // Fixed ≠ Confirmed: both words appear, on their own terms.
    expect(screen.getByText(/Booked · Fixed time/)).toBeVisible();
    expect(screen.getByText(/€24 · Confirmed/)).toBeVisible();
    // Flexible ≠ Unspecified: flexible has a plan.
    expect(screen.getByText(/Flexible · fits after lunch/)).toBeVisible();
    // Estimated communicates uncertainty, with the ~ prefix.
    expect(screen.getByText(/~€10 · Estimated/)).toBeVisible();
    // Free time is legitimate content, not emptiness.
    expect(screen.getByText("Kept on purpose")).toBeVisible();
    // Ambla proposes and the traveler decides.
    expect(screen.getByText("Kept", { exact: true })).toBeVisible();
    expect(screen.getByText("Changed", { exact: true })).toBeVisible();
    // Road journey emphasizes ahead/detour, not nearby.
    expect(screen.getByText("Ahead")).toBeVisible();
    expect(screen.getByText("Detour")).toBeVisible();

    await expectNoAccessibilityViolations(container);
  });
});

describe("invite errors", () => {
  it("keeps invalid, expired, and revoked invites distinct when the API says so", () => {
    expect(inviteErrorCopy("This share code isn't valid.", 403)).toBe(
      "This share code isn't valid.",
    );
    expect(inviteErrorCopy("This invite has expired.", 403)).toBe("This invite has expired.");
    expect(inviteErrorCopy("This invite was turned off by the trip owner.", 403)).toBe(
      "This invite was turned off by the trip owner.",
    );
    expect(inviteErrorCopy(undefined, 400)).toBe(
      "This share code isn't valid. Check the invite and try again.",
    );
  });
});
