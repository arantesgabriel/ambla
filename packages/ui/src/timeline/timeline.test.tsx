// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";

import { Timeline } from "./index.js";

describe("timeline projection view", () => {
  it("renders repeated destinations and skipped history without a map", async () => {
    const user = userEvent.setup();
    const onSelect = (selection: { dayId?: string; itemId?: string }) => {
      selected = selection;
    };
    let selected: { dayId?: string; itemId?: string } = {};

    render(
      <Timeline
        onSelect={onSelect}
        rows={[
          { destinationName: "São Paulo", id: "day-1", kind: "day", ordinal: 1, title: "Day 1" },
          { destinationName: "Paraty", id: "day-2", kind: "day", ordinal: 2, title: "Day 2" },
          {
            dayId: "day-2",
            id: "item-1",
            kind: "item",
            position: 0,
            status: "SKIPPED",
            title: "Boat",
            type: "ACTIVITY",
          },
          { destinationName: "São Paulo", id: "day-3", kind: "day", ordinal: 3, title: "Day 3" },
        ]}
        selectedItemId="item-1"
      />,
    );

    expect(screen.getAllByText(/São Paulo/)).toHaveLength(2);
    expect(screen.getByText(/Paraty/)).toBeTruthy();
    expect(screen.getByText(/Activity · Skipped/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /boat/i }).getAttribute("aria-current")).toBe("true");
    await user.click(screen.getByRole("button", { name: /boat/i }));
    expect(selected).toEqual({ dayId: "day-2", itemId: "item-1" });
  });

  it("names planned status in text so color is not the only signal", async () => {
    render(
      <Timeline
        rows={[
          {
            dayId: "day-1",
            id: "item-1",
            kind: "item",
            position: 0,
            status: "PLANNED",
            title: "Tram 28",
            type: "ACTIVITY",
          },
        ]}
      />,
    );

    expect(screen.getByText(/Activity · Planned/)).toBeTruthy();
  });
});
