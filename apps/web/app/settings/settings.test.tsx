// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { IdentityProvider, type ProductIdentity } from "../identity-context";
import SettingsPage from "./page.js";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const idle: ProductIdentity = {
  registration: "unknown",
  signOutGuest: async () => undefined,
  signOutUser: async () => undefined,
  signingOut: false,
};

describe("account settings", () => {
  it("does not give Visitors User settings", () => {
    render(
      <IdentityProvider value={{ ...idle, registration: "VISITOR" }}>
        <SettingsPage />
      </IdentityProvider>,
    );

    expect(screen.queryByLabelText("Display name")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Plan a trip" })).toBeVisible();
  });

  it("lets a registered User correct their display name", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/v1/privacy/inventory")) {
          return new Response(JSON.stringify({ categories: [] }));
        }
        if (url.includes("/v1/me") && init?.method === "PATCH") {
          return new Response(
            JSON.stringify({
              createdAt: "2026-08-21T12:00:00.000Z",
              displayName: "Ana C.",
              id: "user-1",
            }),
          );
        }
        if (url.includes("/v1/me")) {
          return new Response(
            JSON.stringify({
              createdAt: "2026-08-21T12:00:00.000Z",
              displayName: "Ana",
              id: "user-1",
            }),
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    render(
      <IdentityProvider
        value={{ ...idle, displayName: "Ana", registration: "REGISTERED" }}
      >
        <SettingsPage />
      </IdentityProvider>,
    );

    await waitFor(() => expect(screen.getByLabelText("Display name")).toHaveValue("Ana"));
    await userEvent.setup().clear(screen.getByLabelText("Display name"));
    await userEvent.setup().type(screen.getByLabelText("Display name"), "Ana C.");
    await userEvent.setup().click(screen.getByRole("button", { name: "Save name" }));
    await waitFor(() => expect(screen.getByLabelText("Display name")).toHaveValue("Ana C."));
  });

  it("does not pretend Guest is a full account", () => {
    render(
      <IdentityProvider value={{ ...idle, registration: "GUEST" }}>
        <SettingsPage />
      </IdentityProvider>,
    );

    expect(screen.getByText(/not a full account/i)).toBeVisible();
    expect(screen.queryByLabelText("Display name")).not.toBeInTheDocument();
  });
});
