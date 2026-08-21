// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { ChangeDiff } from "./index.js";

describe("ChangeDiff", () => {
  it("shows kept, changed, why, impact and disables apply when stale", () => {
    render(
      <ChangeDiff
        diff={{
          changed: ["Trevi 15:00 → 16:00"],
          impact: "Later fountain visit.",
          kept: ["Vatican"],
          why: ["Keeps the morning booking intact."],
        }}
        stale
        summary="Move Trevi later"
        onApply={() => undefined}
        onDismiss={() => undefined}
      />,
    );

    expect(screen.getByRole("heading", { name: "Move Trevi later" })).toBeTruthy();
    expect(screen.getByText("Vatican")).toBeTruthy();
    expect(screen.getByText("Trevi 15:00 → 16:00")).toBeTruthy();
    expect(screen.getByText(/trip changed since this suggestion/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apply" })).toHaveProperty("disabled", true);
  });
});
