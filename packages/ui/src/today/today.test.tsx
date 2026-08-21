// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { afterEach, describe, expect, it } from "vitest";

import { TodayView } from "./index.js";

afterEach(cleanup);

describe("Today view", () => {
  it("orders Now, Next, important change and rest with large Directions", async () => {
    const { container } = render(
      <TodayView
        today={{
          importantChange: {
            detail: "2 later plans may be affected.",
            href: "/trips/trip-1/itinerary",
            title: "Your train is delayed by 45 min.",
          },
          next: {
            bookingHref: "/trips/trip-1/bookings",
            bookingLabel: "Booking confirmed",
            directions: {
              appleMapsUrl: "https://maps.apple.com/?daddr=Rome",
              googleMapsUrl: "https://www.google.com/maps/dir/?api=1&destination=Rome",
            },
            leaveAroundLabel: "Leave around 19:00",
            timeLabel: "19:30",
            title: "Roscioli",
            travelLabel: "~22 min travel",
            whenLabel: "Dinner · 19:30",
          },
          now: {
            askAmblaHref: "/trips/trip-1/itinerary",
            detailsHref: "/trips/trip-1/itinerary?item=now-1",
            directions: {
              appleMapsUrl: "https://maps.apple.com/?daddr=Colosseum",
              googleMapsUrl: "https://www.google.com/maps/dir/?api=1&destination=Colosseum",
            },
            kind: "item",
            timeLabel: "10:00–12:00",
            title: "Colosseum",
          },
          restOfDay: [
            {
              bookingConfirmed: false,
              id: "pantheon",
              reduced: false,
              skipped: false,
              timeLabel: "15:30",
              title: "Pantheon",
            },
            {
              bookingConfirmed: false,
              id: "walk",
              reduced: false,
              skipped: true,
              timeLabel: "21:30",
              title: "Night walk",
            },
          ],
        }}
      />,
    );

    expect(screen.getByText("Now")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Colosseum" })).toBeVisible();
    expect(screen.getByText("10:00–12:00")).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Directions" })[0]).toHaveAttribute(
      "href",
      "https://www.google.com/maps/dir/?api=1&destination=Colosseum",
    );
    expect(screen.getByRole("heading", { name: "Roscioli" })).toBeVisible();
    expect(screen.getByText("Booking confirmed")).toBeVisible();
    expect(screen.getByText("Leave around 19:00")).toBeVisible();
    expect(screen.getByRole("link", { name: "Booking" })).toBeVisible();
    expect(screen.getByText("Your train is delayed by 45 min.")).toBeVisible();
    expect(screen.getByText("Night walk")).toBeVisible();
    expect(screen.getByText("Skipped")).toBeVisible();
    const results = await axe(container, { rules: { "color-contrast": { enabled: false } } });
    expect(results.violations).toEqual([]);
  });
});
