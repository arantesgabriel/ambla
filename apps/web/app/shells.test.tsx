// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { afterEach, describe, expect, it } from "vitest";

import { FocusShell, GlobalShell, JourneyShell, TodayShell, TripShell } from "@ambla/ui";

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

describe("application shell contracts", () => {
  it("exposes canonical global navigation and moves focus through the skip link", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <GlobalShell activeGlobal="home">
        <h1>Upcoming trip</h1>
      </GlobalShell>,
    );

    const navigations = screen.getAllByRole("navigation", { name: "Global navigation" });
    expect(navigations).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: "Home" })[0]).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getAllByRole("link", { name: "Trips" })).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: "New Trip" })).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: "Ambla home" })[0]).toHaveTextContent("ambla");
    expect(screen.queryByRole("link", { name: "Ambla" })).not.toBeInTheDocument();

    await user.tab();
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();
    await expectNoAccessibilityViolations(container);
  });

  it("places named session actions in the product chrome, not as a floating control", async () => {
    const { container } = render(
      <GlobalShell
        activeGlobal="home"
        session={<button type="button">Sign out</button>}
      >
        <h1>Upcoming trip</h1>
      </GlobalShell>,
    );

    expect(screen.getAllByRole("button", { name: "Sign out" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("group", { name: "Account" }).length).toBeGreaterThan(0);
    await expectNoAccessibilityViolations(container);
  });

  it("marks the active Trip destination without turning Ambla into navigation", async () => {
    const { container } = render(
      <TripShell activeTrip="bookings" tripId="trip-lisbon" tripName="Lisbon together">
        <h1>Bookings</h1>
      </TripShell>,
    );

    const tripNavigation = screen.getByRole("navigation", { name: "Trip navigation" });
    expect(tripNavigation).toBeVisible();
    expect(screen.getByRole("link", { name: "Bookings" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
    expect(screen.queryByRole("link", { name: "Ambla" })).not.toBeInTheDocument();
    await expectNoAccessibilityViolations(container);
  });

  it("gives FocusShell one named main landmark", async () => {
    const { container } = render(
      <FocusShell title="Create a trip">
        <p>Start with the part you already know.</p>
      </FocusShell>,
    );

    expect(screen.getByRole("main")).toHaveAccessibleName("Create a trip");
    await expectNoAccessibilityViolations(container);
  });

  it("uses TodayShell as a low-attention operational mode without Ambla navigation", async () => {
    const { container } = render(
      <TodayShell tripHref="/trips/trip-1" tripName="Rome">
        <h1>Colosseum</h1>
      </TodayShell>,
    );

    expect(screen.getByText("Today")).toBeVisible();
    expect(screen.getByRole("link", { name: "Plan" })).toHaveAttribute("href", "/trips/trip-1");
    expect(screen.queryByRole("link", { name: "Ambla" })).not.toBeInTheDocument();
    await expectNoAccessibilityViolations(container);
  });

  it("uses JourneyShell as a low-attention operational mode without Ambla navigation", async () => {
    const { container } = render(
      <JourneyShell tripHref="/trips/trip-1" tripName="Road south">
        <h1>Pick up Ana</h1>
      </JourneyShell>,
    );

    expect(screen.getByText("Journey")).toBeVisible();
    expect(screen.getByRole("link", { name: "Plan" })).toHaveAttribute("href", "/trips/trip-1");
    expect(screen.queryByRole("link", { name: "Ambla" })).not.toBeInTheDocument();
    await expectNoAccessibilityViolations(container);
  });
});
