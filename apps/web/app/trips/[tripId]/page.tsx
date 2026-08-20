"use client";

import { Button, Link, StatusLabel, TripShell } from "@ambla/ui";
import type { TripDetail } from "@ambla/contracts";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import { requestJson } from "../../../lib/api";
import styles from "../../page.module.css";

export default function TripOverviewPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;
  const [detail, setDetail] = useState<TripDetail | undefined>();

  useEffect(() => {
    void requestJson<TripDetail>(`/v1/trips/${tripId}`).then((result) => {
      if (result.ok) {
        setDetail(result.data);
      }
    });
  }, [tripId]);

  if (!detail) {
    return (
      <TripShell activeTrip="overview" tripId={tripId} tripName="Opening trip">
        <div className={styles.page}>
          <p className={styles.lede}>Loading this private trip.</p>
        </div>
      </TripShell>
    );
  }

  return (
    <TripShell
      activeTrip="overview"
      headerActions={
        <>
          <Link href={`/trips/${tripId}/travelers`}>Travelers</Link>
        </>
      }
      tripContext={`${detail.phase} · ${detail.trip.destinationName ?? "Dates and destination still open"}`}
      tripId={tripId}
      tripName={detail.trip.name}
    >
      <div className={styles.page}>
        <section className={styles.introduction} aria-labelledby="overview-title">
          <div className={styles.introCopy}>
            <StatusLabel tone="neutral">{detail.phase}</StatusLabel>
            <h1 className={styles.title} id="overview-title">
              {detail.trip.name}
            </h1>
            <p className={styles.lede}>
              This workspace is yours. Ideas, inbox and bookings will grow here without pretending
              they are finished.
            </p>
          </div>
          <div className={styles.introActions}>
            <Link href={`/trips/${tripId}/itinerary`} variant="button">
              Open itinerary
            </Link>
            <Button
              onPress={() => {
                void requestJson(`/v1/trips/${tripId}/archive`, { method: "POST" });
              }}
              variant="tertiary"
            >
              Archive
            </Button>
          </div>
        </section>
      </div>
    </TripShell>
  );
}
