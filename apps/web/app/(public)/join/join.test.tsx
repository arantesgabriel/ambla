// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import JoinRoute from "./page.js";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams("code=SHARED12"),
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  replace.mockReset();
});

describe("InvitationAcceptance surface", () => {
  it("keeps an existing Guest identity and does not schedule a legacy claim", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/v1/experience")) {
          return new Response(
            JSON.stringify({
              actor: { guestIdentityId: "guest-1", kind: "guest" },
              capabilities: [{ id: "JOIN_TRIP", state: "AVAILABLE" }],
              destination: "/home",
              onboarding: { currentVersion: 1, required: false, requiredSteps: [] },
              registration: "GUEST",
            }),
          );
        }
        if (url.includes("/v1/me")) {
          return new Response(JSON.stringify({}), { status: 401 });
        }
        if (url.includes("/v1/join")) {
          return new Response(
            JSON.stringify({
              identity: "GUEST",
              outcome: "created",
              participantId: "participant-2",
              sessionEstablished: false,
              tripId: "trip-2",
            }),
            { status: 201 },
          );
        }
        return new Response("{}", { status: 404 });
      }),
    );
    const user = userEvent.setup();
    render(<JoinRoute />);

    expect(await screen.findByText(/identity already in this browser/i)).toBeVisible();
    await user.type(screen.getByLabelText("Nickname"), "Mia");
    await user.click(screen.getByRole("button", { name: "Join trip" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/trips/trip-2"));
    expect(sessionStorage.getItem("ambla.pending-guest-claim")).toBeNull();
    expect(sessionStorage.getItem("ambla.entry-intent")).toBe("accept-invite");
  });
});
