// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { IdentityProvider, type ProductIdentity } from "./identity-context";
import { ActorProductShell } from "./actor-product-shell";

afterEach(cleanup);

function renderWithIdentity(value: ProductIdentity) {
  return render(
    <IdentityProvider value={value}>
      <ActorProductShell activeGlobal="home" visitorTitle="Continue in this browser">
        <h1>Where do you want to go next?</h1>
      </ActorProductShell>
    </IdentityProvider>,
  );
}

const idle: ProductIdentity = {
  registration: "unknown",
  signOutGuest: async () => undefined,
  signOutUser: async () => undefined,
  signingOut: false,
};

describe("ActorProductShell", () => {
  it("does not impersonate signed-in destinations for a Visitor", () => {
    renderWithIdentity({ ...idle, registration: "VISITOR" });

    expect(screen.queryByRole("navigation", { name: "Global navigation" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Plan a trip" })).toHaveAttribute("href", "/trips/new");
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("shows product chrome after a User Actor exists", () => {
    renderWithIdentity({
      ...idle,
      displayName: "Ana",
      registration: "REGISTERED",
    });

    expect(screen.getAllByRole("navigation", { name: "Global navigation" }).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByRole("heading", { name: "Where do you want to go next?" })).toBeVisible();
  });
});
