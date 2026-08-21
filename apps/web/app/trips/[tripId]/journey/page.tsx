"use client";

import { Button, ChangeDiff, JourneyShell, JourneyView, Link } from "@ambla/ui";
import type { JourneyContract, TripDetail } from "@ambla/contracts";
import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";

import { requestJson } from "../../../../lib/api";
import { readItineraryHref } from "../../../../lib/trip-nav";

interface SmartStopCandidateView {
  categories: string[];
  closed: boolean;
  detourMinutes: number;
  explanation: string;
  id: string;
  minutesAhead: number;
  name: string;
  rating?: number;
}

interface PreviewDiff {
  changed: string[];
  impact: string;
  kept: string[];
  why: string[];
}

export default function TripJourneyPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;
  const [journey, setJourney] = useState<JourneyContract | undefined>();
  const [trip, setTrip] = useState<TripDetail | undefined>();
  const [itineraryHref, setItineraryHref] = useState(`/trips/${tripId}/itinerary`);
  const [mapOpen, setMapOpen] = useState(false);
  const [note, setNote] = useState<string | undefined>();
  const [candidates, setCandidates] = useState<SmartStopCandidateView[]>([]);
  const [preview, setPreview] = useState<{
    candidate: SmartStopCandidateView;
    diff: PreviewDiff;
  }>();
  const [originItemId, setOriginItemId] = useState("");
  const [destinationItemId, setDestinationItemId] = useState("");
  const [plannedDeparture, setPlannedDeparture] = useState("");

  useEffect(() => {
    setItineraryHref(readItineraryHref(tripId));
    void Promise.all([
      requestJson<JourneyContract>(`/v1/trips/${tripId}/journey`),
      requestJson<TripDetail>(`/v1/trips/${tripId}`),
    ]).then(([result, tripResult]) => {
      if (result.ok) setJourney(result.data);
      if (tripResult.ok) {
        setTrip(tripResult.data);
        const planned = tripResult.data.items.filter((item) => item.status !== "IDEA");
        setOriginItemId((current) => current || planned[0]?.id || "");
        setDestinationItemId((current) => current || planned[1]?.id || "");
      }
    });
  }, [tripId]);

  function createJourney(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trip || !originItemId || !destinationItemId || originItemId === destinationItemId) {
      setNote("Choose two different itinerary stops.");
      return;
    }
    void requestJson<JourneyContract>(`/v1/trips/${tripId}/journey`, {
      body: JSON.stringify({
        activate: false,
        destinationItemId,
        originItemId,
        ...(plannedDeparture ? { plannedDeparture } : {}),
      }),
      headers: { "if-match": String(trip.revision) },
      method: "POST",
    }).then((result) => {
      if (!result.ok) {
        setNote("The Road Journey could not be created. Your itinerary is unchanged.");
        return;
      }
      setJourney(result.data);
      setNote(undefined);
    });
  }

  if (!journey) {
    return (
      <JourneyShell tripHref={itineraryHref} tripName="Journey">
        {trip ? (
          <form onSubmit={createJourney}>
            <h1>Create Road Journey</h1>
            <p>Choose two itinerary stops. Ambla keeps this useful even when live routing fails.</p>
            <label>
              Journey origin
              <select
                aria-label="Journey origin"
                onChange={(event) => setOriginItemId(event.target.value)}
                value={originItemId}
              >
                <option value="">Choose origin</option>
                {trip.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Journey destination
              <select
                aria-label="Journey destination"
                onChange={(event) => setDestinationItemId(event.target.value)}
                value={destinationItemId}
              >
                <option value="">Choose destination</option>
                {trip.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Planned departure
              <input
                aria-label="Planned departure"
                onChange={(event) => setPlannedDeparture(event.target.value)}
                type="time"
                value={plannedDeparture}
              />
            </label>
            <Button type="submit">Create Road Journey</Button>
            {note ? <p role="alert">{note}</p> : null}
          </form>
        ) : (
          <p>Loading journey</p>
        )}
      </JourneyShell>
    );
  }

  const loaded = journey;

  function updatePreference(stopPreference: JourneyContract["profile"]["stopPreference"]) {
    void requestJson<JourneyContract>(`/v1/trips/${tripId}/journey/${loaded.travelLegId}/profile`, {
      body: JSON.stringify({ stopPreference }),
      method: "PATCH",
    }).then((result) => {
      if (result.ok) {
        setJourney(result.data);
      }
    });
  }

  function replan() {
    void requestJson<JourneyContract>(`/v1/trips/${tripId}/journey/${loaded.travelLegId}/replan`, {
      method: "POST",
    }).then((result) => {
      if (!result.ok) {
        setNote("Live routing is unavailable. Your current plan is still readable.");
        return;
      }
      setJourney(result.data);
      if (!result.data.degraded) {
        setNote(undefined);
      }
    });
  }

  function findStops() {
    void requestJson<{
      candidates: SmartStopCandidateView[];
      degraded?: boolean;
      detail?: string;
    }>(`/v1/trips/${tripId}/journey/${loaded.travelLegId}/stops?need=COFFEE`).then((result) => {
      if (!result.ok) {
        setNote("Stop search along the route is unavailable. Add a stop by name.");
        return;
      }
      setCandidates(result.data.candidates);
      if (result.data.degraded) {
        setNote(
          result.data.detail ?? "Stop search along the route is unavailable. Add a stop by name.",
        );
      }
    });
  }

  function previewStop(candidate: SmartStopCandidateView) {
    void requestJson<{ diff: PreviewDiff; journey: JourneyContract }>(
      `/v1/trips/${tripId}/journey/${loaded.travelLegId}/stops/preview`,
      { body: JSON.stringify({ candidateId: candidate.id }), method: "POST" },
    ).then((result) => {
      if (result.ok) {
        setPreview({ candidate, diff: result.data.diff });
      }
    });
  }

  function acceptStop() {
    if (!preview) {
      return;
    }
    const versionBefore = loaded.planVersion;
    void requestJson<JourneyContract>(
      `/v1/trips/${tripId}/journey/${loaded.travelLegId}/stops/accept`,
      { body: JSON.stringify({ candidateId: preview.candidate.id }), method: "POST" },
    ).then((result) => {
      if (!result.ok) {
        setNote("The stop was not added. Your current plan is unchanged.");
        return;
      }
      setJourney(result.data);
      setPreview(undefined);
      setCandidates([]);
      if (result.data.planVersion === versionBefore) {
        setNote("The stop was not added. Your current plan is unchanged.");
      }
    });
  }

  return (
    <JourneyShell
      tripHref={itineraryHref}
      tripName={`${journey.originTitle} → ${journey.destinationTitle}`}
    >
      {note ? <p>{note}</p> : null}
      <label>
        Stop style
        <select
          aria-label="Stop style"
          onChange={(event) =>
            updatePreference(event.target.value as JourneyContract["profile"]["stopPreference"])
          }
          value={journey.profile.stopPreference}
        >
          <option value="FEW">Fewer stops</option>
          <option value="BALANCED">Balanced stops</option>
          <option value="FREQUENT">More stops</option>
        </select>
      </label>
      <JourneyView
        fuel={
          journey.fuel
            ? { available: journey.fuel.available, label: journey.fuel.label }
            : { available: false, label: "Price unavailable" }
        }
        journey={journey}
        mapOpen={mapOpen}
        onReplan={replan}
        onToggleMap={() => setMapOpen((open) => !open)}
        weather={
          journey.weather
            ? { source: journey.weather.source, summary: journey.weather.summary }
            : undefined
        }
      />
      <Button onPress={findStops} size="large" variant="secondary">
        Find stop ahead
      </Button>
      {candidates.length > 0 ? (
        <ul>
          {candidates.map((candidate) => (
            <li key={candidate.id}>
              <p>{candidate.name}</p>
              <p>~{candidate.minutesAhead} min ahead</p>
              <p>+{candidate.detourMinutes} min detour</p>
              {candidate.rating === undefined ? null : <p>Rating {candidate.rating}</p>}
              <Button onPress={() => previewStop(candidate)}>Add stop</Button>
            </li>
          ))}
        </ul>
      ) : null}
      {preview ? (
        <div>
          <ChangeDiff
            diff={{
              changed: preview.diff.changed,
              impact: preview.diff.impact,
              kept: preview.diff.kept,
              why: preview.diff.why,
            }}
            summary={`Add ${preview.candidate.name}`}
          />
          <Button onPress={acceptStop} size="large">
            Confirm stop
          </Button>
        </div>
      ) : null}
      <Link href={`/trips/${tripId}/today`} variant="button">
        Today
      </Link>
    </JourneyShell>
  );
}
