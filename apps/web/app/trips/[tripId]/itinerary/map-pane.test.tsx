// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { ItineraryMap } from "./map-pane";

describe("itinerary map presentation", () => {
  it("keeps the textual stop list when Maps credentials are absent", () => {
    render(
      <ItineraryMap
        markers={[{ id: "item-1", latitude: 38.71, longitude: -9.13, title: "Alfama" }]}
        onClose={() => undefined}
        onSelect={() => undefined}
        open
      />,
    );

    expect(screen.getByText(/map is unavailable/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Alfama" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Close map" })).toBeTruthy();
  });
});
