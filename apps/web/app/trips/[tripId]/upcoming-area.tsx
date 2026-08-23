"use client";

import { StatusLabel, TripShell } from "@ambla/ui";
import { useParams } from "next/navigation";

import styles from "../../home/page.module.css";

export function UpcomingTripArea(props: {
  activeTrip: "ideas" | "inbox" | "bookings";
  copy: string;
  title: string;
}) {
  const tripId = useParams<{ tripId: string }>().tripId;
  return (
    <TripShell activeTrip={props.activeTrip} tripId={tripId} tripName={props.title}>
      <div className={styles.page}>
        <StatusLabel tone="neutral">Coming later</StatusLabel>
        <h1 className={styles.title}>{props.title}</h1>
        <p className={styles.lede}>{props.copy}</p>
      </div>
    </TripShell>
  );
}
