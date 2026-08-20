"use client";

import { UpcomingTripArea } from "../upcoming-area";

export default function BookingsPage() {
  return (
    <UpcomingTripArea
      activeTrip="bookings"
      copy="Bookings stay distinct from TripItems. This area will hold confirmation details later."
      title="Bookings"
    />
  );
}
