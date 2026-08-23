// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import NewTripPage from "./page.js";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("new trip draft to account", () => {
  it("shows structured draft value before asking for an account and has no password field", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/v1/auth/methods")) {
          return new Response(JSON.stringify({ google: true, magicLink: true, password: false }));
        }
        if (url.includes("/v1/me")) {
          return new Response(JSON.stringify({}), { status: 401 });
        }
        if (url.includes("/v1/auth/magic-link")) {
          return new Response(
            JSON.stringify({
              detail: "If that email can receive mail, we sent a sign-in link.",
              status: "accepted",
            }),
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );

    render(<NewTripPage />);
    await user.type(screen.getByLabelText("Trip name"), "Lisbon together");
    await user.type(screen.getByLabelText("Destination"), "Lisbon");

    expect(await screen.findByRole("heading", { name: "Lisbon together" })).toBeVisible();
    expect(screen.getByText(/dates not set/i)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Save trip" }));
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await user.type(screen.getByLabelText("Email"), "ana@example.com");
    await user.click(screen.getByRole("button", { name: "Continue with email" }));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeVisible();
    expect(
      screen.getByText("If that email can receive mail, we sent a sign-in link."),
    ).toBeVisible();
    expect(JSON.parse(sessionStorage.getItem("ambla.trip-draft.v1") ?? "{}")).toMatchObject({
      destination: "Lisbon",
      name: "Lisbon together",
    });
  });

  it("restores the draft after an auth round-trip", async () => {
    sessionStorage.setItem(
      "ambla.trip-draft.v1",
      JSON.stringify({ defaultCurrency: "USD", destination: "Kyoto", name: "Japan" }),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/v1/me")) {
          return new Response(JSON.stringify({ displayName: "Ana", id: "user-1" }));
        }
        return new Response(JSON.stringify({ google: false, magicLink: true, password: false }));
      }),
    );

    render(<NewTripPage />);

    await waitFor(() => {
      expect(screen.getByLabelText("Trip name")).toHaveValue("Japan");
    });
    expect(screen.getByText(/signed in as ana/i)).toBeVisible();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  });
});
