/** @vitest-environment jsdom */

import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { describe, expect, it } from "vitest";

import { JourneyView } from "./index.js";

describe("JourneyView", () => {
  it("shows next stop before map and keeps driving, journey and arrival distinct", async () => {
    const { container } = render(
      <JourneyView
        fuel={{ available: false, label: "Price unavailable" }}
        journey={{
          arrivalLabel: "Arrive ~15:00",
          anchor: { protected: true, timeLabel: "13:00", title: "Pick up Ana" },
          degraded: true,
          destinationTitle: "São Paulo",
          distanceLabel: "590 km",
          drivingTimeLabel: "~7h30 driving",
          journeyTimeLabel: "~9h journey",
          nextStop: { protected: true, timeLabel: "13:00", title: "Pick up Ana" },
          originTitle: "Uberlândia",
          planVersion: 1,
          stops: [
            { id: "1", title: "Uberlândia" },
            { id: "2", title: "Pick up Ana" },
            { id: "3", title: "São Paulo" },
          ],
        }}
        onReplan={() => undefined}
        onToggleMap={() => undefined}
      />,
    );
    expect(screen.getByText("~7h30 driving")).toBeVisible();
    expect(screen.getByText("Price unavailable")).toBeVisible();
    expect(screen.queryByText(/weather/i)).not.toBeInTheDocument();
    expect(screen.getByText("~9h journey")).toBeVisible();
    expect(screen.getByText("Arrive ~15:00")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Pick up Ana" })).toBeVisible();
    expect(screen.getByText("Fixed time")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Ambla" })).not.toBeInTheDocument();
    const results = await axe(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});
