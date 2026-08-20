"use client";

import { UpcomingTripArea } from "../upcoming-area";

export default function InboxPage() {
  return (
    <UpcomingTripArea
      activeTrip="inbox"
      copy="Inbox capture is not ready yet. You can still plan this trip by hand from the itinerary."
      title="Inbox"
    />
  );
}
