"use client";

import { Button, FormField, StatusLabel, TextField, Timeline, TripShell } from "@ambla/ui";
import type { TripDetail, TripItemType } from "@ambla/contracts";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";

import { requestJson } from "../../../../lib/api";
import { useTripLive } from "../../../../lib/trip-live";
import styles from "./itinerary.module.css";
import { ItineraryMap } from "./map-pane";

const itemTypes: Array<{ label: string; value: TripItemType }> = [
  { label: "Place", value: "PLACE" },
  { label: "Restaurant", value: "RESTAURANT" },
  { label: "Lodging", value: "LODGING" },
  { label: "Activity", value: "ACTIVITY" },
  { label: "Event", value: "EVENT" },
  { label: "Transport", value: "TRANSPORT" },
  { label: "Custom", value: "CUSTOM" },
  { label: "Free time", value: "FREE_TIME" },
];

export default function ItineraryRoute() {
  return (
    <Suspense fallback={<p>Loading itinerary.</p>}>
      <ItineraryPage />
    </Suspense>
  );
}

function ItineraryPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tripId = useParams<{ tripId: string }>().tripId;
  const selectedDayId = searchParams.get("day") ?? undefined;
  const selectedItemId = searchParams.get("item") ?? undefined;
  const [detail, setDetail] = useState<TripDetail | undefined>();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<TripItemType>("PLACE");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [dayTitle, setDayTitle] = useState("");
  const [destinationName, setDestinationName] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<
    Array<{ address?: string; externalId: string; name: string; provider: "GOOGLE" }>
  >([]);
  const [selectedPlace, setSelectedPlace] = useState<
    { address?: string; externalId: string; name: string; provider: "GOOGLE" } | undefined
  >();
  const [placeDegraded, setPlaceDegraded] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(min-width: 64rem)").matches) {
      setMapOpen(true);
    }
  }, []);

  const load = useCallback(async () => {
    const result = await requestJson<TripDetail>(`/v1/trips/${tripId}`);
    if (result.ok) {
      setDetail(result.data);
      setError(undefined);
    }
  }, [tripId]);

  const onInvalidate = useCallback(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void load();
  }, [load]);

  useTripLive(tripId, detail?.revision, onInvalidate);

  function select(selection: { dayId?: string; itemId?: string }) {
    const params = new URLSearchParams();
    if (selection.dayId) {
      params.set("day", selection.dayId);
    }
    if (selection.itemId) {
      params.set("item", selection.itemId);
    }
    const query = params.toString();
    router.replace(query ? `/trips/${tripId}/itinerary?${query}` : `/trips/${tripId}/itinerary`);
  }

  async function command(path: string, init?: RequestInit) {
    if (!detail) {
      return;
    }
    const result = await requestJson<{ detail?: string }>(path, {
      ...init,
      headers: { "if-match": String(detail.revision), ...init?.headers },
    });
    if (!result.ok) {
      setError(
        typeof result.data.detail === "string"
          ? result.data.detail
          : "That change could not be saved.",
      );
      return;
    }
    await load();
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await command(`/v1/trips/${tripId}/items`, {
      body: JSON.stringify({
        title,
        type,
        ...(selectedDayId ? { dayId: selectedDayId } : {}),
        ...(startTime.trim() ? { startTime } : {}),
        ...(endTime.trim() ? { endTime } : {}),
        ...(durationMinutes.trim() ? { durationMinutes: Number(durationMinutes) } : {}),
        ...(selectedPlace
          ? {
              placeCandidate: {
                confidence: "TRUSTED_SOURCE",
                externalId: selectedPlace.externalId,
                name: selectedPlace.name,
                provider: selectedPlace.provider,
                ...(selectedPlace.address === undefined ? {} : { address: selectedPlace.address }),
              },
            }
          : {}),
      }),
      method: "POST",
    });
    setTitle("");
    setStartTime("");
    setEndTime("");
    setDurationMinutes("");
    setSelectedPlace(undefined);
    setPlaceResults([]);
    setPlaceQuery("");
  }

  const selectedItem = detail?.items.find((item) => item.id === selectedItemId);
  const markers = (detail?.places ?? []).flatMap((place) => {
    const item = detail?.items.find((entry) => entry.placeId === place.id);
    if (!item || place.latitude === undefined || place.longitude === undefined) {
      return [];
    }
    return [
      {
        id: item.id,
        latitude: place.latitude,
        longitude: place.longitude,
        title: item.title,
        selected: item.id === selectedItemId,
      },
    ];
  });

  if (!detail) {
    return (
      <TripShell activeTrip="itinerary" tripId={tripId} tripName="Itinerary">
        <p>Loading itinerary.</p>
      </TripShell>
    );
  }

  return (
    <TripShell
      activeTrip="itinerary"
      tripContext={`${detail.phase} · revision ${detail.revision}`}
      tripId={tripId}
      tripName={detail.trip.name}
    >
      <div className={styles.workspace}>
        <section className={styles.timelinePane} aria-labelledby="timeline-title">
          <h1 className={styles.heading} id="timeline-title">
            Timeline
          </h1>
          <p className={styles.copy}>
            Time, order, place and free time stay visible here even with no map loaded.
          </p>
          <Timeline
            onSelect={select}
            rows={detail.timeline.rows as never}
            {...(selectedDayId === undefined ? {} : { selectedDayId })}
            {...(selectedItemId === undefined ? {} : { selectedItemId })}
          />
          <Button onPress={() => setMapOpen(true)} variant="secondary">
            Open map
          </Button>
        </section>
        <ItineraryMap
          markers={markers}
          onClose={() => setMapOpen(false)}
          onSelect={(itemId) =>
            select({ itemId, ...(selectedDayId ? { dayId: selectedDayId } : {}) })
          }
          open={mapOpen}
        />
        <section className={styles.editor} aria-labelledby="editor-title">
          <h2 className={styles.heading} id="editor-title">
            Plan manually
          </h2>
          <p className={styles.copy}>Place search can fail; the name field still saves the stop.</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void requestJson<{
                candidates?: Array<{
                  address?: string;
                  externalId: string;
                  name: string;
                  provider: "GOOGLE";
                }>;
                degraded?: boolean;
                detail?: string;
              }>(`/v1/trips/${tripId}/places/search`, {
                body: JSON.stringify({ query: placeQuery }),
                method: "POST",
              }).then((result) => {
                if (!result.ok || result.data.degraded) {
                  setPlaceDegraded(true);
                  setPlaceResults([]);
                  setError(
                    typeof result.data.detail === "string"
                      ? result.data.detail
                      : "Places search is unavailable. Add the stop by name.",
                  );
                  return;
                }
                setPlaceDegraded(false);
                setPlaceResults(result.data.candidates ?? []);
              });
            }}
          >
            <TextField
              label="Search a place"
              name="placeQuery"
              onChange={setPlaceQuery}
              value={placeQuery}
            />
            <Button type="submit" variant="secondary">
              Search places
            </Button>
          </form>
          {placeDegraded ? (
            <p className={styles.copy} role="status">
              Places search is unavailable. Keep the title you typed and add the stop manually.
            </p>
          ) : null}
          {placeResults.length > 0 ? (
            <ul className={styles.placeResults} aria-label="Place suggestions">
              {placeResults.map((candidate) => (
                <li key={candidate.externalId}>
                  <Button
                    onPress={() => {
                      setSelectedPlace(candidate);
                      setTitle(candidate.name);
                    }}
                    variant={
                      selectedPlace?.externalId === candidate.externalId ? "secondary" : "tertiary"
                    }
                  >
                    {candidate.name}
                    {candidate.address ? ` · ${candidate.address}` : ""}
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void command(`/v1/trips/${tripId}/days`, {
                body: JSON.stringify({ title: dayTitle || undefined }),
                method: "POST",
              });
              setDayTitle("");
            }}
          >
            <TextField label="New day" name="dayTitle" onChange={setDayTitle} value={dayTitle} />
            <Button type="submit">Add day</Button>
          </form>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void command(`/v1/trips/${tripId}/destinations`, {
                body: JSON.stringify({ name: destinationName }),
                method: "POST",
              });
              setDestinationName("");
            }}
          >
            <TextField
              label="Destination"
              name="destination"
              onChange={setDestinationName}
              value={destinationName}
            />
            <Button type="submit">Add destination</Button>
          </form>
          <form className={styles.itemForm} onSubmit={(event) => void addItem(event)}>
            <TextField
              isRequired
              label="Item title"
              name="title"
              onChange={setTitle}
              value={title}
            />
            <FormField htmlFor="item-type" label="Type">
              <select
                className={styles.select}
                id="item-type"
                onChange={(event) => setType(event.target.value as TripItemType)}
                value={type}
              >
                {itemTypes.map((itemType) => (
                  <option key={itemType.value} value={itemType.value}>
                    {itemType.label}
                  </option>
                ))}
              </select>
            </FormField>
            <div className={styles.times}>
              <TextField label="Start" name="startTime" onChange={setStartTime} value={startTime} />
              <TextField label="End" name="endTime" onChange={setEndTime} value={endTime} />
              <TextField
                label="Duration (min)"
                name="duration"
                onChange={setDurationMinutes}
                value={durationMinutes}
              />
            </div>
            <Button type="submit">Add to {selectedDayId ? "selected day" : "Ideas"}</Button>
          </form>
          {selectedItem ? (
            <div className={styles.actions}>
              <StatusLabel tone="neutral">{selectedItem.type.replace("_", " ")}</StatusLabel>
              <Button
                onPress={() =>
                  void command(`/v1/trips/${tripId}/items/${selectedItem.id}/move`, {
                    body: JSON.stringify({ direction: "up" }),
                    method: "POST",
                  })
                }
                variant="secondary"
              >
                Move up
              </Button>
              <Button
                onPress={() =>
                  void command(`/v1/trips/${tripId}/items/${selectedItem.id}/move`, {
                    body: JSON.stringify({ direction: "down" }),
                    method: "POST",
                  })
                }
                variant="secondary"
              >
                Move down
              </Button>
              <Button
                onPress={() => {
                  const siblings = detail.items
                    .filter((item) => item.dayId === selectedItem.dayId)
                    .sort((left, right) => left.position - right.position);
                  const index = siblings.findIndex((item) => item.id === selectedItem.id);
                  const next = siblings[index + 1];
                  if (!next) {
                    setError("Add another stop on this day before connecting travel.");
                    return;
                  }
                  void requestJson<{ travelLeg?: { id: string } }>(
                    `/v1/trips/${tripId}/travel-legs`,
                    {
                      body: JSON.stringify({
                        destinationItemId: next.id,
                        originItemId: selectedItem.id,
                      }),
                      headers: { "if-match": String(detail.revision) },
                      method: "POST",
                    },
                  ).then((result) => {
                    if (!result.ok || !result.data.travelLeg) {
                      setError("Travel could not be saved.");
                      return;
                    }
                    void command(
                      `/v1/trips/${tripId}/travel-legs/${result.data.travelLeg.id}/estimate`,
                      {
                        method: "POST",
                      },
                    );
                  });
                }}
                variant="secondary"
              >
                Travel to next stop
              </Button>
              <Button
                onPress={() =>
                  void command(`/v1/trips/${tripId}/items/${selectedItem.id}/ideas`, {
                    method: "POST",
                  })
                }
                variant="tertiary"
              >
                Send to Ideas
              </Button>
              <Button
                onPress={() =>
                  void command(`/v1/trips/${tripId}/items/${selectedItem.id}/skip`, {
                    method: "POST",
                  })
                }
                variant="tertiary"
              >
                Skip
              </Button>
              <Button
                onPress={() =>
                  void command(`/v1/trips/${tripId}/items/${selectedItem.id}`, { method: "DELETE" })
                }
                variant="destructive"
              >
                Delete
              </Button>
              <Button
                onPress={() =>
                  void requestJson(`/v1/trips/${tripId}/items/${selectedItem.id}/priority`, {
                    body: JSON.stringify({ level: "MUST_SEE" }),
                    method: "POST",
                  })
                }
                variant="secondary"
              >
                Must see
              </Button>
              <Button
                onPress={() =>
                  void requestJson(`/v1/trips/${tripId}/items/${selectedItem.id}/flexibility`, {
                    body: JSON.stringify({ date: "FIXED", place: "FIXED", startTime: "FLEXIBLE" }),
                    headers: { "if-match": String(detail.revision) },
                    method: "PATCH",
                  }).then(() => void load())
                }
                variant="tertiary"
              >
                Place and date fixed
              </Button>
            </div>
          ) : null}
          {error ? <p className={styles.error}>{error}</p> : null}
        </section>
      </div>
    </TripShell>
  );
}
