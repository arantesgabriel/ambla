// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { recoverGuestIdentity } from "../../../lib/auth";
import RecoverRoute from "./page.js";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams("returnTo=/home"),
}));
vi.mock("../../../lib/auth", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../lib/auth")>();
  return { ...original, recoverGuestIdentity: vi.fn() };
});

afterEach(() => {
  cleanup();
  replace.mockReset();
  vi.mocked(recoverGuestIdentity).mockReset();
});

describe("guest recovery surface", () => {
  it("continues into the product when the recovery cookie is valid", async () => {
    vi.mocked(recoverGuestIdentity).mockResolvedValue(true);
    render(<RecoverRoute />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/home"));
  });

  it("fails generically and offers registration instead of guessing identifiers", async () => {
    vi.mocked(recoverGuestIdentity).mockResolvedValue(false);
    render(<RecoverRoute />);
    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(/couldn.t restore a guest session/i);
    expect(screen.queryByText(/guest-1|trip-1|Mia/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in or create an account" })).toBeVisible();
  });
});
