"use client";

import { Button, ChangeDiff, TextField, TodayShell, TodayView } from "@ambla/ui";
import type { TodayContract, TripDetail } from "@ambla/contracts";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import { requestJson } from "../../../../lib/api";
import { readItineraryHref } from "../../../../lib/trip-nav";

interface DelayProposal {
  diff: {
    changed: string[];
    impact: string;
    kept: string[];
    why: string[];
  };
  proposal: { changeSet: { summary: string }; id: string; status: string };
}

const promptKey = (tripId: string) => `ambla.location.prompt.${tripId}`;

export default function TripTodayPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;
  const [today, setToday] = useState<TodayContract | undefined>();
  const [itineraryHref, setItineraryHref] = useState(`/trips/${tripId}/itinerary`);
  const [showPrompt, setShowPrompt] = useState(false);
  const [locationNote, setLocationNote] = useState<string | undefined>();
  const [delayOpen, setDelayOpen] = useState(false);
  const [delayMinutes, setDelayMinutes] = useState("40");
  const [proposal, setProposal] = useState<DelayProposal | undefined>();
  const [delayError, setDelayError] = useState<string | undefined>();

  useEffect(() => {
    setItineraryHref(readItineraryHref(tripId));
    setShowPrompt(sessionStorage.getItem(promptKey(tripId)) !== "dismissed");
    void Promise.all([
      requestJson<TodayContract>(`/v1/trips/${tripId}/today`),
      requestJson<TripDetail>(`/v1/trips/${tripId}`),
    ]).then(([result]) => {
      if (result.ok) setToday(result.data);
    });
  }, [tripId]);

  function dismissPrompt() {
    sessionStorage.setItem(promptKey(tripId), "dismissed");
    setShowPrompt(false);
  }

  function useLocation() {
    if (!navigator.geolocation) {
      setLocationNote("Location is unavailable on this device. Today still works.");
      dismissPrompt();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        dismissPrompt();
        void requestJson<{ derivedLabel?: string; mayInferDelay?: boolean; usability?: string }>(
          `/v1/trips/${tripId}/today/context`,
          {
            body: JSON.stringify({
              accuracyMeters: position.coords.accuracy,
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              observedAt: new Date(position.timestamp).toISOString(),
            }),
            method: "POST",
          },
        ).then((result) => {
          if (!result.ok) {
            setLocationNote("Today still works without live location.");
            return;
          }
          if (result.data.derivedLabel) {
            setLocationNote(result.data.derivedLabel);
            return;
          }
          if (result.data.usability === "coarse" || result.data.usability === "stale") {
            setLocationNote(
              "Your location is not precise enough to confirm whether you passed the stop.",
            );
            return;
          }
          setLocationNote("Location is on for this session only. It is not saved.");
        });
      },
      () => {
        dismissPrompt();
        setLocationNote("Location is off. Today still works from the saved plan.");
      },
      { enableHighAccuracy: false, maximumAge: 30_000, timeout: 8_000 },
    );
  }

  function submitDelay() {
    const minutes = Number(delayMinutes);
    void requestJson<DelayProposal>(`/v1/trips/${tripId}/today/delay`, {
      body: JSON.stringify({ delayMinutes: minutes }),
      method: "POST",
    }).then((result) => {
      if (!result.ok) {
        setDelayError(
          "detail" in (result.data as { detail?: string })
            ? ((result.data as { detail?: string }).detail ??
                "You need a connection to change the trip.")
            : "A delay preview needs a timed stop later today.",
        );
        return;
      }
      setProposal(result.data);
      setDelayOpen(false);
      setDelayError(undefined);
    });
  }

  if (!today) {
    return (
      <TodayShell tripHref={`/trips/${tripId}`} tripName="Opening Today">
        <p>Loading today’s plan.</p>
      </TodayShell>
    );
  }

  return (
    <TodayShell tripHref={itineraryHref} tripName={today.tripName}>
      <TodayView
        ambla={{
          unavailable: !today.providersAvailable.ambla,
          ...(locationNote === undefined ? {} : { message: locationNote }),
        }}
        onRunningLate={() => setDelayOpen(true)}
        today={today}
        weather={
          today.weather
            ? { source: today.weather.source, summary: today.weather.summary }
            : undefined
        }
      />
      {showPrompt ? (
        <section aria-labelledby="location-title">
          <h2 id="location-title">Use your current location?</h2>
          <p>
            It helps Ambla estimate how far you are from the next stop and detect meaningful delays.
          </p>
          <Button onPress={useLocation} size="large">
            Use location
          </Button>
          <Button onPress={dismissPrompt} size="large" variant="secondary">
            Not now
          </Button>
        </section>
      ) : null}
      {delayOpen ? (
        <section aria-labelledby="delay-title">
          <h2 id="delay-title">I’m running late</h2>
          <p>This creates a preview. The official plan does not change until you apply it.</p>
          <TextField label="Minutes late" onChange={setDelayMinutes} value={delayMinutes} />
          <Button onPress={submitDelay} size="large">
            Preview change
          </Button>
          {delayError ? <p role="status">{delayError}</p> : null}
        </section>
      ) : null}
      {proposal ? (
        <ChangeDiff
          diff={proposal.diff}
          onApply={() =>
            void requestJson(`/v1/trips/${tripId}/proposals/${proposal.proposal.id}/apply`, {
              method: "POST",
            }).then(() => setProposal(undefined))
          }
          onDismiss={() =>
            void requestJson(`/v1/trips/${tripId}/proposals/${proposal.proposal.id}/dismiss`, {
              method: "POST",
            }).then(() => setProposal(undefined))
          }
          summary={proposal.proposal.changeSet.summary}
        />
      ) : null}
    </TodayShell>
  );
}
