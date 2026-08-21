"use client";

import { Button, StatusLabel } from "../primitives/index.js";

import styles from "./journey.module.css";

export interface JourneyStopView {
  readonly protected: boolean;
  readonly timeLabel: string;
  readonly title: string;
}

export interface JourneyViewModel {
  readonly arrivalLabel: string;
  readonly anchor?: JourneyStopView | undefined;
  readonly degraded: boolean;
  readonly destinationTitle: string;
  readonly distanceLabel?: string | undefined;
  readonly drivingTimeLabel: string;
  readonly journeyTimeLabel: string;
  readonly nextStop?: JourneyStopView | undefined;
  readonly originTitle: string;
  readonly planVersion: number;
  readonly stops: ReadonlyArray<{ readonly id: string; readonly title: string }>;
}

export interface JourneyViewProps {
  readonly journey: JourneyViewModel;
  readonly mapOpen?: boolean;
  readonly onReplan?: () => void;
  readonly onToggleMap?: () => void;
  readonly weather?: { readonly summary: string; readonly source: string } | undefined;
  readonly fuel?: { readonly available: boolean; readonly label: string } | undefined;
}

export function JourneyView({
  fuel,
  journey,
  mapOpen,
  onReplan,
  onToggleMap,
  weather,
}: JourneyViewProps) {
  return (
    <div className={styles.journey}>
      <section aria-labelledby="journey-next" className={styles.block}>
        <p className={styles.kicker} id="journey-next">
          Next stop
        </p>
        <h2 className={styles.title}>{journey.nextStop?.title ?? journey.destinationTitle}</h2>
        <p className={styles.time}>{journey.nextStop?.timeLabel ?? journey.arrivalLabel}</p>
      </section>
      <section aria-labelledby="journey-timing" className={styles.metrics}>
        <h2 className={styles.kicker} id="journey-timing">
          Timing
        </h2>
        <p>{journey.drivingTimeLabel}</p>
        <p>{journey.journeyTimeLabel}</p>
        <p>{journey.arrivalLabel}</p>
        {journey.distanceLabel ? <p>{journey.distanceLabel}</p> : null}
      </section>
      {journey.anchor ? (
        <section aria-labelledby="journey-anchor" className={styles.anchor}>
          <p className={styles.kicker} id="journey-anchor">
            Protected stop
          </p>
          <p className={styles.title}>{journey.anchor.title}</p>
          <p className={styles.time}>{journey.anchor.timeLabel}</p>
          <StatusLabel>Fixed time</StatusLabel>
        </section>
      ) : null}
      <div className={styles.actions}>
        {onReplan ? (
          <Button onPress={onReplan} size="large">
            Replan journey
          </Button>
        ) : null}
        {onToggleMap ? (
          <Button onPress={onToggleMap} size="large" variant="secondary">
            {mapOpen ? "Hide map" : "Show map"}
          </Button>
        ) : null}
      </div>
      {mapOpen ? (
        <p className={styles.meta}>
          The map is optional. Next stop and timing stay readable without it.
        </p>
      ) : null}
      {weather ? (
        <p className={styles.meta}>
          {weather.summary} · {weather.source}
        </p>
      ) : null}
      {fuel ? <StatusLabel>{fuel.label}</StatusLabel> : null}
      {journey.degraded ? (
        <StatusLabel>Live routing is unavailable. Your current plan is still readable.</StatusLabel>
      ) : null}
      <section aria-labelledby="journey-timeline">
        <h2 className={styles.kicker} id="journey-timeline">
          {journey.originTitle} → {journey.destinationTitle}
        </h2>
        <ol className={styles.stops}>
          {journey.stops.map((stop) => (
            <li key={stop.id}>{stop.title}</li>
          ))}
        </ol>
        <p className={styles.meta}>Plan version {journey.planVersion}</p>
      </section>
    </div>
  );
}
