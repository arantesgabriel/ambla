"use client";

import { Button } from "@ambla/ui";
import { useId, useState } from "react";

import styles from "./itinerary.module.css";

export interface MapMarker {
  readonly id: string;
  readonly selected?: boolean;
  readonly title: string;
  readonly latitude: number;
  readonly longitude: number;
}

export function ItineraryMap(props: {
  markers: readonly MapMarker[];
  onClose: () => void;
  onSelect: (itemId: string) => void;
  open: boolean;
}) {
  const browserKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;
  const [failed] = useState(!browserKey);
  const titleId = useId();

  if (!props.open) {
    return null;
  }

  return (
    <section
      aria-labelledby={titleId}
      className={styles.mapPane}
      data-mode={failed ? "fallback" : "map"}
    >
      <div className={styles.mapHeader}>
        <h2 className={styles.heading} id={titleId}>
          Map
        </h2>
        <Button onPress={props.onClose} variant="tertiary">
          Close map
        </Button>
      </div>
      {failed ? (
        <p className={styles.copy}>
          Map is unavailable. Every stop, time and action stays in the Timeline.
        </p>
      ) : (
        <p className={styles.copy}>Map canvas loads only on this itinerary view.</p>
      )}
      <ul aria-label="Mapped stops" className={styles.markerList}>
        {props.markers.map((marker) => (
          <li key={marker.id}>
            <Button
              onPress={() => props.onSelect(marker.id)}
              variant={marker.selected ? "secondary" : "tertiary"}
            >
              {marker.title}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
