// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import NewTripPage from "./page.js";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  push.mockReset();
});

describe("new trip draft to account", () => {
  it("keeps a Visitor on Focus chrome without authenticated global destinations", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/v1/experience")) {
          return new Response(
            JSON.stringify({
              actor: { kind: "visitor" },
              capabilities: [],
              destination: "/home",
              onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
              registration: "VISITOR",
            }),
          );
        }
        if (url.includes("/v1/me")) {
          return new Response("{}", { status: 401 });
        }
        return new Response(JSON.stringify({ google: true, magicLink: true, password: false }));
      }),
    );

    render(<NewTripPage />);

    expect(await screen.findByLabelText("Trip name")).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Global navigation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "New Trip" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
  });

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

  it("continues as Guest, clears the draft, and lands on the normal Trip itinerary", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROGRESSIVE_IDENTITY", "true");
    const requests: Array<{ body?: string; idempotencyKey?: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/v1/me")) {
          return new Response(JSON.stringify({}), { status: 401 });
        }
        if (url.includes("/v1/experience")) {
          return new Response(
            JSON.stringify({
              actor: { kind: "visitor" },
              capabilities: [{ id: "PERSIST_FIRST_TRIP", state: "AVAILABLE" }],
              destination: "/home",
              onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
              registration: "VISITOR",
            }),
          );
        }
        if (url.includes("/v1/guest/trips")) {
          const idempotencyKey = new Headers(init?.headers).get("idempotency-key") ?? undefined;
          requests.push({
            body: String(init?.body ?? ""),
            ...(idempotencyKey ? { idempotencyKey } : {}),
          });
          return new Response(JSON.stringify({ id: "trip-guest-1" }), { status: 201 });
        }
        return new Response("{}", { status: 404 });
      }),
    );
    const user = userEvent.setup();
    render(<NewTripPage />);
    await user.type(screen.getByLabelText("Trip name"), "Lisbon together");
    await screen.findByText(/save it as a guest in this browser/i);
    await user.click(screen.getByRole("button", { name: "Save trip" }));
    await user.type(screen.getByLabelText("Your name"), "Mia");
    await user.click(screen.getByRole("button", { name: "Continue as guest" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/trips/trip-guest-1/itinerary"));
    expect(requests).toHaveLength(1);
    expect(requests[0]?.idempotencyKey).toMatch(/^[0-9a-f-]{16,}$/i);
    expect(JSON.parse(requests[0]?.body ?? "{}")).toMatchObject({
      displayName: "Mia",
      name: "Lisbon together",
    });
    expect(sessionStorage.getItem("ambla.trip-draft.v1")).toBeNull();
  });

  it("explains the registration gate when the Guest-created Trip slot is occupied", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROGRESSIVE_IDENTITY", "true");
    const intentRequests: Array<{ body: string; method: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/v1/experience")) {
          return new Response(
            JSON.stringify({
              actor: { guestIdentityId: "guest-1", kind: "guest" },
              capabilities: [
                {
                  id: "CREATE_TRIP",
                  reason: "REGISTER_TO_CREATE_ANOTHER_TRIP",
                  state: "REGISTRATION_REQUIRED",
                },
                { id: "MANUAL_PLANNING", state: "AVAILABLE" },
              ],
              destination: "/trips/new",
              onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
              registration: "GUEST",
            }),
          );
        }
        if (url.includes("/v1/me")) {
          return new Response(JSON.stringify({}), { status: 401 });
        }
        if (url.includes("/v1/entry-intents/additional-trip")) {
          if (init?.method === "PUT") {
            intentRequests.push({ body: String(init.body ?? ""), method: init.method });
          }
          return new Response(
            JSON.stringify({
              action: "CREATE_TRIP",
              destination: "/trips/new",
              draft:
                init?.method === "PUT"
                  ? JSON.parse(String(init.body ?? "{}")).draft
                  : undefined,
              expiresAt: "2026-08-25T12:00:00.000Z",
              kind: "plan-trip",
            }),
            { status: 201 },
          );
        }
        return new Response(JSON.stringify({ google: false, magicLink: true, password: false }));
      }),
    );

    const user = userEvent.setup();
    render(<NewTripPage />);
    await user.type(screen.getByLabelText("Trip name"), "Another trip");
    await waitFor(() => expect(screen.getByText(/manual planning/i)).toBeVisible());
    await user.click(screen.getByRole("button", { name: "Save trip" }));

    expect(screen.getByText(/register to create another trip/i)).toBeVisible();
    await waitFor(() => expect(intentRequests).toHaveLength(1));
    expect(JSON.parse(intentRequests[0]?.body ?? "{}")).toMatchObject({
      action: "CREATE_TRIP",
      destination: "/trips/new",
      draft: { name: "Another trip" },
      kind: "plan-trip",
    });
    expect(screen.getByRole("button", { name: "Continue with email" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Continue as guest" })).not.toBeInTheDocument();
    expect(screen.queryByText(/credit/i)).not.toBeInTheDocument();
  });

  it("restores the durable additional-Trip draft after the auth round-trip", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROGRESSIVE_IDENTITY", "true");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/v1/entry-intents/additional-trip")) {
          return new Response(
            JSON.stringify({
              action: "CREATE_TRIP",
              destination: "/trips/new",
              draft: {
                defaultCurrency: "USD",
                destination: "Osaka",
                name: "Japan together",
              },
              expiresAt: "2026-08-25T12:00:00.000Z",
              kind: "plan-trip",
            }),
          );
        }
        if (url.includes("/v1/me")) {
          return new Response(JSON.stringify({ displayName: "Ana", id: "user-1" }));
        }
        if (url.includes("/v1/experience")) {
          return new Response(
            JSON.stringify({
              actor: { kind: "user", user: { displayName: "Ana", id: "user-1" } },
              capabilities: [{ id: "CREATE_TRIP", state: "AVAILABLE" }],
              destination: "/home",
              onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
              registration: "REGISTERED",
            }),
          );
        }
        return new Response(JSON.stringify({ google: false, magicLink: true, password: false }));
      }),
    );

    render(<NewTripPage />);

    await waitFor(() => expect(screen.getByLabelText("Trip name")).toHaveValue("Japan together"));
    expect(screen.getByLabelText("Destination")).toHaveValue("Osaka");
    expect(screen.getByText(/signed in as ana/i)).toBeVisible();
  });

  it("does not offer Continue as guest when first-Trip persist is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_PROGRESSIVE_IDENTITY", "true");
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/v1/experience")) {
          return new Response(
            JSON.stringify({
              actor: { kind: "visitor" },
              capabilities: [{ id: "PERSIST_FIRST_TRIP", state: "REGISTRATION_REQUIRED" }],
              destination: "/home",
              onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
              registration: "VISITOR",
            }),
          );
        }
        if (url.includes("/v1/me")) {
          return new Response("{}", { status: 401 });
        }
        return new Response(JSON.stringify({ google: true, magicLink: true, password: false }));
      }),
    );

    render(<NewTripPage />);
    await user.type(screen.getByLabelText("Trip name"), "Lisbon");
    await screen.findByText(/sign in or create an account to save it/i);
    await user.click(screen.getByRole("button", { name: "Save trip" }));
    expect(await screen.findByText(/sign in or create an account to save this trip/i)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Continue as guest" })).not.toBeInTheDocument();
  });
});
