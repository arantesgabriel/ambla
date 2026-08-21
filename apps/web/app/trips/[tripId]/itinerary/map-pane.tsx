"use client";

import { Button } from "@ambla/ui";
import { useEffect, useId, useRef, useState } from "react";

import styles from "./itinerary.module.css";

export interface MapMarker {
  readonly id: string;
  readonly selected?: boolean;
  readonly title: string;
  readonly latitude: number;
  readonly longitude: number;
}

interface MapsApi {
  readonly AdvancedMarkerElement: new (options: Record<string, unknown>) => {
    addListener(event: string, listener: () => void): void;
  };
  readonly LatLngBounds: new () => { extend(position: { lat: number; lng: number }): void };
  readonly Map: new (
    element: HTMLElement,
    options: Record<string, unknown>,
  ) => {
    fitBounds(bounds: unknown): void;
  };
}

let mapsPromise: Promise<MapsApi> | undefined;

async function loadGoogleMaps(browserKey: string): Promise<MapsApi> {
  mapsPromise ??= new Promise((resolve, reject) => {
    const callback = `amblaMapsReady${String(Date.now())}`;
    const scope = window as typeof window & {
      [key: string]: unknown;
      google?: {
        maps?: {
          LatLngBounds: MapsApi["LatLngBounds"];
          Map: MapsApi["Map"];
          marker?: { AdvancedMarkerElement: MapsApi["AdvancedMarkerElement"] };
        };
      };
    };
    scope[callback] = () => {
      const maps = scope.google?.maps;
      const AdvancedMarkerElement = maps?.marker?.AdvancedMarkerElement;
      if (!maps || !AdvancedMarkerElement) {
        reject(new Error("Google Maps marker library unavailable"));
        return;
      }
      resolve({ AdvancedMarkerElement, LatLngBounds: maps.LatLngBounds, Map: maps.Map });
      delete scope[callback];
    };
    const script = document.createElement("script");
    script.async = true;
    script.defer = true;
    script.onerror = () => reject(new Error("Google Maps failed to load"));
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(browserKey)}&libraries=marker&loading=async&v=weekly&callback=${callback}`;
    document.head.append(script);
  });
  return mapsPromise;
}

export function ItineraryMap(props: {
  browserKey?: string;
  loadMaps?: (browserKey: string) => Promise<MapsApi>;
  markers: readonly MapMarker[];
  onClose: () => void;
  onSelect: (itemId: string) => void;
  open: boolean;
}) {
  const browserKey = props.browserKey ?? process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;
  const [failed, setFailed] = useState(!browserKey);
  const [ready, setReady] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!props.open || !browserKey || !canvasRef.current) {
      return;
    }
    let active = true;
    void (props.loadMaps ?? loadGoogleMaps)(browserKey)
      .then((maps) => {
        if (!active || !canvasRef.current) {
          return;
        }
        const map = new maps.Map(canvasRef.current, {
          center: props.markers[0]
            ? { lat: props.markers[0].latitude, lng: props.markers[0].longitude }
            : { lat: 0, lng: 0 },
          mapId: "AMBLA_ITINERARY",
          zoom: props.markers.length > 0 ? 12 : 2,
        });
        const bounds = new maps.LatLngBounds();
        props.markers.forEach((marker, index) => {
          const position = { lat: marker.latitude, lng: marker.longitude };
          bounds.extend(position);
          const content = document.createElement("button");
          content.ariaLabel = `${String(index + 1)}. ${marker.title}`;
          content.className = (marker.selected ? styles.mapMarkerSelected : styles.mapMarker) ?? "";
          content.textContent = String(index + 1);
          const advancedMarker = new maps.AdvancedMarkerElement({
            content,
            gmpClickable: true,
            map,
            position,
            title: marker.title,
          });
          advancedMarker.addListener("click", () => props.onSelect(marker.id));
        });
        if (props.markers.length > 1) {
          map.fitBounds(bounds);
        }
        setFailed(false);
        setReady(true);
      })
      .catch(() => {
        if (active) {
          setFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [browserKey, props.loadMaps, props.markers, props.onSelect, props.open]);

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
      ) : null}
      {browserKey ? (
        <div
          aria-label="Interactive itinerary map"
          className={styles.mapCanvas}
          data-ready={ready}
          ref={canvasRef}
          role="application"
        />
      ) : null}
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
