"use client";

import { Link, StatusLabel } from "@ambla/ui";
import type { TripSummary } from "@ambla/contracts";
import { useEffect, useState } from "react";

import { ActorProductShell } from "../actor-product-shell";
import { requestJson } from "../../lib/api";
import styles from "../home/page.module.css";

export default function TripsPage() {
  const [trips, setTrips] = useState<TripSummary[]>([]);

  useEffect(() => {
    void requestJson<{ trips: TripSummary[] }>("/v1/trips").then((result) => {
      if (result.ok) {
        setTrips(result.data.trips);
      }
    });
  }, []);

  return (
    <ActorProductShell activeGlobal="trips" visitorTitle="Your trips wait behind a session">
      <div className={styles.page}>
        <section className={styles.introduction} aria-labelledby="trips-title">
          <div className={styles.introCopy}>
            <StatusLabel tone="neutral">Your trips</StatusLabel>
            <h1 className={styles.title} id="trips-title">
              Continue where you left off
            </h1>
            <p className={styles.lede}>
              Open trips stay private to you until you invite someone. Archived is not the same as
              cancelled.
            </p>
          </div>
          <div className={styles.introActions}>
            <Link href="/trips/new" variant="button">
              New trip
            </Link>
            <Link href="/privacy">Privacy</Link>
          </div>
        </section>
        {trips.length === 0 ? (
          <p className={styles.lede}>No saved trips yet.</p>
        ) : (
          <ul className={styles.tripFacts} aria-label="Saved trips">
            {trips.map((trip) => (
              <li key={trip.id}>
                <p className={styles.factLabel}>{trip.phase}</p>
                <p className={styles.factValue}>
                  <Link href={`/trips/${trip.id}`}>{trip.name}</Link>
                </p>
                <p className={styles.sectionCopy}>
                  {trip.destinationName ?? "Destination still open"}
                  {trip.administrativeState === "ARCHIVED" ? " · Archived" : ""}
                  {trip.administrativeState === "CANCELLED" ? " · Cancelled" : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ActorProductShell>
  );
}
