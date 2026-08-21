"use client";

import { Button, Link, StatusLabel } from "../primitives/index.js";

import styles from "./today.module.css";

export interface TodayDirectionsView {
  readonly appleMapsUrl: string;
  readonly googleMapsUrl: string;
}

export interface TodayNowView {
  readonly address?: string | undefined;
  readonly askAmblaHref: string;
  readonly detailsHref?: string | undefined;
  readonly directions?: TodayDirectionsView | undefined;
  readonly kind: "free_time" | "item";
  readonly timeLabel: string;
  readonly title: string;
}

export interface TodayNextView {
  readonly address?: string | undefined;
  readonly bookingHref?: string | undefined;
  readonly bookingLabel?: string | undefined;
  readonly directions?: TodayDirectionsView | undefined;
  readonly leaveAroundLabel?: string | undefined;
  readonly timeLabel: string;
  readonly title: string;
  readonly travelLabel?: string | undefined;
  readonly whenLabel: string;
}

export interface TodayImportantChangeView {
  readonly detail: string;
  readonly href: string;
  readonly title: string;
}

export interface TodayRestEntryView {
  readonly bookingConfirmed: boolean;
  readonly id: string;
  readonly reduced: boolean;
  readonly skipped: boolean;
  readonly timeLabel: string;
  readonly title: string;
}

export interface TodayViewModel {
  readonly importantChange?: TodayImportantChangeView | undefined;
  readonly next?: TodayNextView | undefined;
  readonly now: TodayNowView;
  readonly restOfDay: readonly TodayRestEntryView[];
}

export interface TodayViewProps {
  readonly ambla?: {
    readonly message?: string | undefined;
    readonly unavailable?: boolean | undefined;
  };
  readonly onRunningLate?: () => void;
  readonly today: TodayViewModel;
  readonly weather?: { readonly summary: string; readonly source: string } | undefined;
}

export function TodayView({ ambla, onRunningLate, today, weather }: TodayViewProps) {
  return (
    <div className={styles.today}>
      <section aria-labelledby="today-now" className={styles.block}>
        <p className={styles.kicker} id="today-now">
          Now
        </p>
        <h2 className={styles.title}>{today.now.title}</h2>
        <p className={styles.time}>{today.now.timeLabel}</p>
        {today.now.address ? <p className={styles.meta}>{today.now.address}</p> : null}
        <div className={styles.actions}>
          {today.now.detailsHref ? (
            <Link href={today.now.detailsHref} size="large" variant="button">
              Details
            </Link>
          ) : null}
          {today.now.directions ? <DirectionsLink directions={today.now.directions} /> : null}
          <Link href={today.now.askAmblaHref} size="large" variant="button">
            Ask Ambla
          </Link>
        </div>
      </section>

      {today.next ? (
        <section aria-labelledby="today-next" className={styles.block}>
          <p className={styles.kicker} id="today-next">
            Next
          </p>
          <h2 className={styles.title}>{today.next.title}</h2>
          <p className={styles.time}>{today.next.whenLabel}</p>
          {today.next.bookingLabel ? (
            <StatusLabel tone="success">{today.next.bookingLabel}</StatusLabel>
          ) : null}
          {today.next.leaveAroundLabel ? (
            <p className={styles.meta}>{today.next.leaveAroundLabel}</p>
          ) : null}
          {today.next.travelLabel ? <p className={styles.meta}>{today.next.travelLabel}</p> : null}
          {today.next.address ? <p className={styles.meta}>{today.next.address}</p> : null}
          <div className={styles.actions}>
            {today.next.directions ? <DirectionsLink directions={today.next.directions} /> : null}
            {today.next.bookingHref ? (
              <Link href={today.next.bookingHref} size="large" variant="button">
                Booking
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      {today.importantChange ? (
        <section aria-labelledby="today-change" className={styles.change}>
          <p className={styles.kicker} id="today-change">
            Important
          </p>
          <h2 className={styles.title}>{today.importantChange.title}</h2>
          <p className={styles.meta}>{today.importantChange.detail}</p>
          <Link href={today.importantChange.href} size="large" variant="button">
            Review day
          </Link>
        </section>
      ) : null}

      {today.restOfDay.length > 0 ? (
        <section aria-labelledby="today-rest">
          <h2 className={styles.restTitle} id="today-rest">
            Rest of day
          </h2>
          <ol className={styles.rest}>
            {today.restOfDay.map((entry) => (
              <li
                className={entry.reduced ? `${styles.restItem} ${styles.reduced}` : styles.restItem}
                key={entry.id}
              >
                <span className={styles.restTime}>{entry.timeLabel}</span>
                <span className={styles.restBody}>
                  <span className={styles.restName}>{entry.title}</span>
                  {entry.skipped ? <span className={styles.restFlag}>Skipped</span> : null}
                  {entry.bookingConfirmed ? (
                    <span className={styles.restFlag}>Confirmed</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {onRunningLate ? (
        <div className={styles.actions}>
          <Button onPress={onRunningLate} size="large" variant="secondary">
            I’m running late
          </Button>
        </div>
      ) : null}

      {weather ? (
        <p className={styles.meta}>
          {weather.summary} · {weather.source}
        </p>
      ) : null}

      {ambla ? (
        <p className={styles.meta} role="status">
          {ambla.message ??
            (ambla.unavailable
              ? "Ambla is unavailable. Today still works from the saved plan."
              : "Ask Ambla from this trip without changing the official plan.")}
        </p>
      ) : null}
    </div>
  );
}

function DirectionsLink({ directions }: { directions: TodayDirectionsView }) {
  return (
    <Link
      href={directions.googleMapsUrl}
      rel="noopener noreferrer"
      size="large"
      target="_blank"
      variant="button"
    >
      Directions
    </Link>
  );
}
