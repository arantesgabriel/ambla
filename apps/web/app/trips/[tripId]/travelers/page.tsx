"use client";

import { Button, FormField, StatusLabel, TextField, TripShell } from "@ambla/ui";
import type { TripDetail } from "@ambla/contracts";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { requestJson } from "../../../../lib/api";
import styles from "../../../home/page.module.css";

interface Traveler {
  accessLevel: "VIEW" | "PARTICIPATE" | "EDIT";
  displayName: string;
  displayLabel?: string;
  id: string;
  isOwner: boolean;
  kind: "guest" | "user";
  state: string;
}

export default function TravelersPage() {
  const tripId = useParams<{ tripId: string }>().tripId;
  const [travelers, setTravelers] = useState<Traveler[]>([]);
  const [disagreements, setDisagreements] = useState<Array<{ field: string; values: string[] }>>(
    [],
  );
  const [code, setCode] = useState<string | undefined>();
  const [pace, setPace] = useState("");
  const [walking, setWalking] = useState("");
  const [constraint, setConstraint] = useState("");
  const [error, setError] = useState<string | undefined>();

  const load = useCallback(async () => {
    const [result] = await Promise.all([
      requestJson<{
        disagreements?: Array<{ field: string; values: string[] }>;
        participants?: Traveler[];
      }>(`/v1/trips/${tripId}/travelers`),
      requestJson<TripDetail>(`/v1/trips/${tripId}`),
    ]);
    if (result.ok) {
      setTravelers(result.data.participants ?? []);
      setDisagreements(result.data.disagreements ?? []);
    }
  }, [tripId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <TripShell
      activeTrip="overview"
      headerActions={
        <Button
          onPress={() => {
            void requestJson<{ code?: string }>(`/v1/trips/${tripId}/share-links`, {
              method: "POST",
            }).then((result: { data: { code?: string }; ok: boolean }) => {
              if (result.ok) {
                setCode(result.data.code);
              } else {
                setError("Only the owner can manage sharing.");
              }
            });
          }}
          variant="secondary"
        >
          Share
        </Button>
      }
      tripId={tripId}
      tripName="Travelers"
    >
      <div className={styles.page}>
        <StatusLabel tone="neutral">Trip members</StatusLabel>
        <h1 className={styles.title}>Travelers</h1>
        <p className={styles.lede}>
          Access is View, Participate or Edit. Ownership is a responsibility, not an identity type.
        </p>
        <ul className={styles.tripFacts}>
          {travelers.map((traveler) => (
            <li key={traveler.id}>
              <p className={styles.factValue}>
                {traveler.displayLabel ?? traveler.displayName}
                {traveler.isOwner ? " · Owner" : ""}
              </p>
              <p className={styles.factLabel}>
                {traveler.accessLevel} · {traveler.kind === "guest" ? "Guest" : "Account"}
              </p>
            </li>
          ))}
        </ul>
        {disagreements.length > 0 ? (
          <p className={styles.lede}>
            Preferences differ:{" "}
            {disagreements.map((entry) => `${entry.field} ${entry.values.join(" vs ")}`).join("; ")}
            .
          </p>
        ) : null}
        {code ? <p className={styles.factValue}>Share code {code}</p> : null}
        <form
          className={styles.introActions}
          onSubmit={(event) => {
            event.preventDefault();
            void requestJson(`/v1/trips/${tripId}/me/profile`, {
              body: JSON.stringify({
                ...(pace ? { pace } : {}),
                ...(walking ? { walkingPreference: walking } : {}),
              }),
              method: "PATCH",
            }).then(() => void load());
          }}
        >
          <TextField label="Your pace" name="pace" onChange={setPace} value={pace} />
          <FormField htmlFor="walking" label="Walking preference">
            <select
              id="walking"
              onChange={(event) => setWalking(event.target.value)}
              value={walking}
            >
              <option value="">Not set yet</option>
              <option value="LOW">Low</option>
              <option value="MODERATE">Moderate</option>
              <option value="HIGH">High</option>
            </select>
          </FormField>
          <Button type="submit" variant="secondary">
            Save my preferences
          </Button>
        </form>
        <form
          className={styles.introActions}
          onSubmit={(event) => {
            event.preventDefault();
            void requestJson(`/v1/trips/${tripId}/constraints`, {
              body: JSON.stringify({ scope: "TRIP", type: "note", value: constraint }),
              method: "POST",
            }).then((result) => {
              if (result.ok) {
                setConstraint("");
                void load();
              } else if (result.status === 409) {
                setError("Review the latest trip before saving this constraint again.");
              }
            });
          }}
        >
          <TextField
            label="Hard constraint"
            name="constraint"
            onChange={setConstraint}
            value={constraint}
          />
          <Button type="submit" variant="secondary">
            Add constraint
          </Button>
        </form>
        {error ? <p role="alert">{error}</p> : null}
      </div>
    </TripShell>
  );
}
