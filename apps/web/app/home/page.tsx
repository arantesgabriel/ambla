"use client";

import { Link, StatusLabel } from "@ambla/ui";
import type { HomeContextContract } from "@ambla/contracts";
import { useEffect, useState } from "react";

import { ActorProductShell } from "../actor-product-shell";
import { requestJson } from "../../lib/api";
import styles from "./page.module.css";

export default function HomePage() {
  const [home, setHome] = useState<HomeContextContract>({ context: "empty" });

  useEffect(() => {
    void requestJson<HomeContextContract>("/v1/home").then((result) => {
      if (result.ok) {
        setHome(result.data);
      }
    });
  }, []);

  const trip = home.trip;

  return (
    <ActorProductShell activeGlobal="home" visitorTitle="Continue in this browser">
      <div className={styles.page}>
        {trip ? (
          <section className={styles.introduction} aria-labelledby="home-title">
            <div className={styles.introCopy}>
              <StatusLabel tone="neutral">
                {home.context === "active"
                  ? "Active"
                  : home.context === "upcoming"
                    ? "Upcoming"
                    : home.context === "past"
                      ? "Past"
                      : "Planning"}
              </StatusLabel>
              <h1 className={styles.title} id="home-title">
                {trip.name}
              </h1>
              <p className={styles.lede}>
                {trip.destinationName ?? "Destination still open"}
                {trip.startDate || trip.endDate
                  ? ` · ${trip.startDate ?? "Dates not set"}–${trip.endDate ?? "open"}`
                  : " · Dates not set"}
              </p>
            </div>
            <div className={styles.introActions}>
              <Link
                href={
                  home.context === "active"
                    ? `/trips/${trip.id}/today`
                    : `/trips/${trip.id}/itinerary`
                }
                variant="button"
              >
                {home.context === "active" ? "Open Today" : "Continue planning"}
              </Link>
            </div>
          </section>
        ) : (
          <section className={styles.introduction} aria-labelledby="home-title">
            <div className={styles.introCopy}>
              <StatusLabel tone="neutral">Private trips</StatusLabel>
              <h1 className={styles.title} id="home-title">
                Where do you want to go next?
              </h1>
              <p className={styles.lede}>
                Start with a name and anything you already know. AMBLA stays useful even before an
                account, a map, or Ambla.
              </p>
            </div>
            <div className={styles.introActions}>
              <Link href="/trips/new" variant="button">
                Plan a trip
              </Link>
              <Link href="/trips">Your trips</Link>
              <Link href="/privacy">Privacy</Link>
            </div>
          </section>
        )}
      </div>
    </ActorProductShell>
  );
}
