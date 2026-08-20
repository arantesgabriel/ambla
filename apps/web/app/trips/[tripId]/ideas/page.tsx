"use client";

import { UpcomingTripArea } from "../upcoming-area";

export default function IdeasPage() {
  return (
    <UpcomingTripArea
      activeTrip="ideas"
      copy="Ideas are TripItems that are not yet placed. Capture will land here without becoming a second source of truth."
      title="Ideas"
    />
  );
}
