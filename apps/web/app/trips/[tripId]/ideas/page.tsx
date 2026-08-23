"use client";

import { Button, FormField, Link, StatusLabel, TextField, TripShell } from "@ambla/ui";
import type { TripDetail } from "@ambla/contracts";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { requestJson } from "../../../../lib/api";
import { readItineraryHref } from "../../../../lib/trip-nav";
import styles from "../../../home/page.module.css";

interface IdeaItem {
  id: string;
  status: string;
  title: string;
  type: string;
}

export default function IdeasPage() {
  const tripId = useParams<{ tripId: string }>().tripId;
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [days, setDays] = useState<TripDetail["days"]>([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [itineraryHref, setItineraryHref] = useState(`/trips/${tripId}/itinerary`);

  const load = useCallback(async () => {
    const [listed, detail] = await Promise.all([
      requestJson<{ ideas?: IdeaItem[] }>(`/v1/trips/${tripId}/ideas`),
      requestJson<TripDetail>(`/v1/trips/${tripId}`),
    ]);
    if (listed.ok) {
      setIdeas(listed.data.ideas ?? []);
    }
    if (detail.ok) {
      setDays(detail.data.days);
    }
  }, [tripId]);

  useEffect(() => {
    setItineraryHref(readItineraryHref(tripId));
    void load();
  }, [load, tripId]);

  async function addIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await requestJson<{ detail?: string }>(`/v1/trips/${tripId}/ideas`, {
      body: JSON.stringify({ title }),
      method: "POST",
    });
    if (!result.ok) {
      setError(
        typeof result.data.detail === "string"
          ? result.data.detail
          : "The idea could not be saved.",
      );
      return;
    }
    setTitle("");
    await load();
  }

  async function placeOnDay(itemId: string, dayId: string) {
    const result = await requestJson<{ detail?: string }>(
      `/v1/trips/${tripId}/items/${itemId}/move`,
      {
        body: JSON.stringify({ dayId }),
        method: "POST",
      },
    );
    if (!result.ok) {
      setError(
        typeof result.data.detail === "string"
          ? result.data.detail
          : "The idea could not be placed.",
      );
      return;
    }
    await load();
  }

  return (
    <TripShell activeTrip="ideas" itineraryHref={itineraryHref} tripId={tripId} tripName="Ideas">
      <div className={styles.page}>
        <StatusLabel tone="neutral">Unplaced</StatusLabel>
        <h1 className={styles.title}>Ideas</h1>
        <p className={styles.lede}>
          Ideas stay off the itinerary until you place them. They are the same items, not a second
          list of truth.
        </p>
        {ideas.length === 0 ? (
          <p className={styles.lede}>No ideas yet. Capture one without inventing a day or time.</p>
        ) : (
          <ul className={styles.tripFacts}>
            {ideas.map((idea) => (
              <li key={idea.id}>
                <p className={styles.factValue}>{idea.title}</p>
                <p className={styles.factLabel}>Unplaced · {idea.type}</p>
                {days.length > 0 ? (
                  <FormField htmlFor={`day-${idea.id}`} label="Place on a day">
                    <select
                      id={`day-${idea.id}`}
                      defaultValue=""
                      onChange={(event) => {
                        if (event.target.value) {
                          void placeOnDay(idea.id, event.target.value);
                        }
                      }}
                    >
                      <option value="">Choose a day</option>
                      {days.map((day) => (
                        <option key={day.id} value={day.id}>
                          {day.title ?? `Day ${day.ordinal}`}
                        </option>
                      ))}
                    </select>
                  </FormField>
                ) : (
                  <Link href={`/trips/${tripId}/itinerary`}>Open itinerary to add a day</Link>
                )}
              </li>
            ))}
          </ul>
        )}
        <form className={styles.introActions} onSubmit={(event) => void addIdea(event)}>
          <TextField label="Idea title" name="title" onChange={setTitle} value={title} />
          <Button type="submit">Save idea</Button>
        </form>
        {error ? <p role="alert">{error}</p> : null}
      </div>
    </TripShell>
  );
}
