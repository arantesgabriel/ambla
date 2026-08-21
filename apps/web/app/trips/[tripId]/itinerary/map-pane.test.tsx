// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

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

  it("renders an interactive Maps canvas and maps marker selection back to the Timeline", async () => {
    const onSelect = vi.fn();
    const markerListeners: Array<() => void> = [];
    const loadMaps = vi.fn(async () => ({
      AdvancedMarkerElement: class {
        public constructor() {}
        public addListener(_event: string, listener: () => void) {
          markerListeners.push(listener);
        }
      },
      LatLngBounds: class {
        public extend() {}
      },
      Map: class {
        public fitBounds() {}
      },
    }));

    render(
      <ItineraryMap
        browserKey="browser-key"
        loadMaps={loadMaps}
        markers={[
          { id: "item-1", latitude: 38.71, longitude: -9.13, selected: true, title: "Alfama" },
        ]}
        onClose={() => undefined}
        onSelect={onSelect}
        open
      />,
    );

    await waitFor(() => expect(loadMaps).toHaveBeenCalledWith("browser-key"));
    expect(screen.getByLabelText("Interactive itinerary map")).toBeTruthy();
    markerListeners[0]?.();
    expect(onSelect).toHaveBeenCalledWith("item-1");
  });
});
