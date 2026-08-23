"use client";

import { Button, FormField, StatusLabel, TextField, TripShell } from "@ambla/ui";
import type { TripDetail } from "@ambla/contracts";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { requestJson } from "../../../../lib/api";
import { readItineraryHref } from "../../../../lib/trip-nav";
import styles from "../../../home/page.module.css";

interface BookingView {
  confirmationCode?: string;
  id: string;
  provider?: string;
  status: string;
  totalPrice?: { amount: string; currency: string };
  type: string;
  components: Array<{
    id: string;
    startLocalDate?: string;
    startLocalTime?: string;
    timezone?: string;
    tripItemId?: string;
  }>;
}

export default function BookingsPage() {
  const tripId = useParams<{ tripId: string }>().tripId;
  const [bookings, setBookings] = useState<BookingView[]>([]);
  const [mismatches, setMismatches] = useState<Array<{ detail: string }>>([]);
  const [signals, setSignals] = useState<Array<{ detail: string }>>([]);
  const [provider, setProvider] = useState("");
  const [confirmationCode, setConfirmationCode] = useState("");
  const [startLocalDate, setStartLocalDate] = useState("");
  const [startLocalTime, setStartLocalTime] = useState("");
  const [timezone, setTimezone] = useState("Europe/Lisbon");
  const [error, setError] = useState<string | undefined>();
  const [itineraryHref, setItineraryHref] = useState(`/trips/${tripId}/itinerary`);

  const load = useCallback(async () => {
    const [result] = await Promise.all([
      requestJson<{
        bookings?: BookingView[];
        mismatches?: Array<{ detail: string }>;
        signals?: Array<{ detail: string }>;
      }>(`/v1/trips/${tripId}/bookings`),
      requestJson<TripDetail>(`/v1/trips/${tripId}`),
    ]);
    if (result.ok) {
      setBookings(result.data.bookings ?? []);
      setMismatches(result.data.mismatches ?? []);
      setSignals(result.data.signals ?? []);
    }
  }, [tripId]);

  useEffect(() => {
    setItineraryHref(readItineraryHref(tripId));
    void load();
  }, [load, tripId]);

  async function addBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await requestJson<{ detail?: string }>(`/v1/trips/${tripId}/bookings`, {
      body: JSON.stringify({
        components: [
          {
            startLocalDate: startLocalDate || undefined,
            startLocalTime: startLocalTime || undefined,
            timezone,
          },
        ],
        confirmationCode: confirmationCode || undefined,
        provider: provider || undefined,
        status: "CONFIRMED",
        type: "FLIGHT",
      }),
      method: "POST",
    });
    if (!result.ok) {
      setError(
        typeof result.data.detail === "string"
          ? result.data.detail
          : "The booking could not be saved.",
      );
      return;
    }
    setConfirmationCode("");
    setProvider("");
    await load();
  }

  return (
    <TripShell
      activeTrip="bookings"
      itineraryHref={itineraryHref}
      tripId={tripId}
      tripName="Bookings"
    >
      <div className={styles.page}>
        <StatusLabel tone="neutral">External commitments</StatusLabel>
        <h1 className={styles.title}>Bookings</h1>
        <p className={styles.lede}>
          A booking is not a timeline item. Changing the itinerary never rewrites the reservation.
        </p>
        {bookings.length === 0 ? (
          <p className={styles.lede}>
            No bookings added yet. Add anything already confirmed so planning can work around it.
          </p>
        ) : (
          <ul className={styles.tripFacts}>
            {bookings.map((booking) => (
              <li key={booking.id}>
                <p className={styles.factValue}>
                  {booking.type}{" "}
                  {booking.status === "CONFIRMED" ? "· Booking confirmed" : `· ${booking.status}`}
                </p>
                <p className={styles.factLabel}>
                  {booking.provider ?? "Manual"}
                  {booking.totalPrice
                    ? ` · ${booking.totalPrice.amount} ${booking.totalPrice.currency}`
                    : ""}
                  {booking.components[0]?.timezone ? ` · ${booking.components[0].timezone}` : ""}
                  {booking.confirmationCode ? " · confirmation saved" : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
        {mismatches.map((mismatch) => (
          <p key={mismatch.detail} role="status">
            {mismatch.detail}
          </p>
        ))}
        {signals.map((signal) => (
          <p key={signal.detail} role="status">
            {signal.detail}
          </p>
        ))}
        <form className={styles.introActions} onSubmit={(event) => void addBooking(event)}>
          <TextField label="Provider" name="provider" onChange={setProvider} value={provider} />
          <TextField
            label="Confirmation code"
            name="confirmationCode"
            onChange={setConfirmationCode}
            value={confirmationCode}
          />
          <TextField
            label="Local date"
            name="startLocalDate"
            onChange={setStartLocalDate}
            value={startLocalDate}
          />
          <TextField
            label="Local time"
            name="startLocalTime"
            onChange={setStartLocalTime}
            value={startLocalTime}
          />
          <FormField htmlFor="timezone" label="Timezone">
            <input
              id="timezone"
              onChange={(event) => setTimezone(event.target.value)}
              value={timezone}
            />
          </FormField>
          <Button type="submit">Add booking</Button>
        </form>
        {error ? <p role="alert">{error}</p> : null}
      </div>
    </TripShell>
  );
}
