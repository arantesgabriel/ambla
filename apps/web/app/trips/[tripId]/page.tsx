"use client";

import { Link, StatusLabel, TripShell } from "@ambla/ui";
import type { TripDetail } from "@ambla/contracts";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import { requestJson } from "../../../lib/api";
import { readItineraryHref } from "../../../lib/trip-nav";
import styles from "../../home/page.module.css";

export default function TripOverviewPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;
  const [detail, setDetail] = useState<TripDetail | undefined>();
  const [itineraryHref, setItineraryHref] = useState(`/trips/${tripId}/itinerary`);

  useEffect(() => {
    setItineraryHref(readItineraryHref(tripId));
    void requestJson<TripDetail>(`/v1/trips/${tripId}`).then((result) => {
      if (result.ok) {
        setDetail(result.data);
      }
    });
  }, [tripId]);

  if (!detail) {
    return (
      <TripShell
        activeTrip="overview"
        itineraryHref={itineraryHref}
        tripId={tripId}
        tripName="Opening trip"
      >
        <div className={styles.page}>
          <p className={styles.lede}>Loading this private trip.</p>
        </div>
      </TripShell>
    );
  }

  const overview = detail.overview;

  return (
    <TripShell
      activeTrip="overview"
      headerActions={
        <>
          {detail.phase === "ACTIVE" ? <Link href={`/trips/${tripId}/today`}>Today</Link> : null}
          <Link href={`/trips/${tripId}/travelers`}>Travelers</Link>
        </>
      }
      itineraryHref={itineraryHref}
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
              {overview?.nextAction.detail ??
                "This workspace is yours. Continue from itinerary, ideas, inbox or bookings."}
            </p>
          </div>
          <div className={styles.introActions}>
            <Link href={overview?.nextAction.href ?? itineraryHref} variant="button">
              {overview?.nextAction.label ?? "Open itinerary"}
            </Link>
            <Link href={`/trips/${tripId}/ideas`}>Ideas</Link>
            <Link href={`/trips/${tripId}/inbox`}>Inbox</Link>
            <Link href={`/trips/${tripId}/bookings`}>Bookings</Link>
          </div>
        </section>
        {overview && overview.signals.length > 0 ? (
          <section aria-labelledby="overview-signals">
            <h2 className={styles.sectionTitle} id="overview-signals">
              Worth a look
            </h2>
            <ul className={styles.tripFacts}>
              {overview.signals.map((signal) => (
                <li key={`${signal.kind}-${signal.detail}`}>
                  <p className={styles.factValue}>{signal.detail}</p>
                  {signal.href ? (
                    <p className={styles.factLabel}>
                      <Link href={signal.href}>Open</Link>
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {overview && overview.participantNames.length > 0 ? (
          <section aria-labelledby="overview-people">
            <h2 className={styles.sectionTitle} id="overview-people">
              Travelers
            </h2>
            <p className={styles.sectionCopy}>{overview.participantNames.join(", ")}</p>
          </section>
        ) : null}
        {overview && overview.costLines.length > 0 ? (
          <section aria-labelledby="overview-cost">
            <h2 className={styles.sectionTitle} id="overview-cost">
              Booked costs
            </h2>
            <ul className={styles.tripFacts}>
              {overview.costLines.map((line) => (
                <li key={`${line.label}-${line.amount}`}>
                  <p className={styles.factValue}>
                    {line.amount} {line.currency}
                  </p>
                  <p className={styles.factLabel}>{line.label}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </TripShell>
  );
}
