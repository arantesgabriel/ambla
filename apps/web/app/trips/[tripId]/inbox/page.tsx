"use client";

import { Button, FormField, StatusLabel, TextField, TripShell } from "@ambla/ui";
import type { TripDetail } from "@ambla/contracts";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { requestJson } from "../../../../lib/api";
import { readItineraryHref } from "../../../../lib/trip-nav";
import styles from "../../../home/page.module.css";

interface InboxEntryView {
  candidate?: { extractionFailed?: boolean; kind: string; title: string };
  contentType: string;
  id: string;
  rawContent: string;
  sourceUrl?: string;
  status: string;
}

export default function InboxPage() {
  const tripId = useParams<{ tripId: string }>().tripId;
  const [entries, setEntries] = useState<InboxEntryView[]>([]);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [itineraryHref, setItineraryHref] = useState(`/trips/${tripId}/itinerary`);

  const load = useCallback(async () => {
    const [result] = await Promise.all([
      requestJson<{ entries?: InboxEntryView[] }>(`/v1/trips/${tripId}/inbox`),
      requestJson<TripDetail>(`/v1/trips/${tripId}`),
    ]);
    if (result.ok) {
      setEntries(result.data.entries ?? []);
    }
  }, [tripId]);

  useEffect(() => {
    setItineraryHref(readItineraryHref(tripId));
    void load();
  }, [load, tripId]);

  async function pasteText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await requestJson<{ detail?: string }>(`/v1/trips/${tripId}/inbox`, {
      body: JSON.stringify({ text }),
      method: "POST",
    });
    if (!result.ok) {
      setError(
        typeof result.data.detail === "string"
          ? result.data.detail
          : "The note could not be saved.",
      );
      return;
    }
    setText("");
    await load();
  }

  async function pasteLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await requestJson<{ detail?: string }>(`/v1/trips/${tripId}/inbox/paste-link`, {
      body: JSON.stringify({ url }),
      method: "POST",
    });
    if (!result.ok) {
      setError(
        typeof result.data.detail === "string"
          ? result.data.detail
          : "That link could not be captured.",
      );
      return;
    }
    setUrl("");
    await load();
  }

  async function act(entryId: string, action: "accept" | "dismiss") {
    const result =
      action === "accept"
        ? await requestJson<{ detail?: string }>(`/v1/trips/${tripId}/inbox/${entryId}/accept`, {
            body: JSON.stringify({ target: "IDEA" }),
            method: "POST",
          })
        : await requestJson<{ detail?: string }>(`/v1/trips/${tripId}/inbox/${entryId}/dismiss`, {
            method: "POST",
          });
    if (!result.ok) {
      setError(
        typeof result.data.detail === "string"
          ? result.data.detail
          : "That capture could not be updated.",
      );
      return;
    }
    await load();
  }

  return (
    <TripShell activeTrip="inbox" itineraryHref={itineraryHref} tripId={tripId} tripName="Inbox">
      <div className={styles.page}>
        <StatusLabel tone="neutral">Capture</StatusLabel>
        <h1 className={styles.title}>Inbox</h1>
        <p className={styles.lede}>
          Paste text or a link, review the candidate, then accept it as an idea or booking. The
          original source stays even if extraction fails.
        </p>
        {entries.length === 0 ? (
          <p className={styles.lede}>Nothing captured yet. Paste a note or use Paste a link.</p>
        ) : (
          <ul className={styles.tripFacts}>
            {entries.map((entry) => (
              <li key={entry.id}>
                <p className={styles.factValue}>
                  {entry.candidate?.title ?? entry.rawContent.slice(0, 80)}
                </p>
                <p className={styles.factLabel}>
                  {entry.status}
                  {entry.candidate?.kind ? ` · ${entry.candidate.kind}` : ""}
                  {entry.sourceUrl ? ` · ${entry.sourceUrl}` : ""}
                  {entry.candidate?.extractionFailed ? " · source kept, review manually" : ""}
                </p>
                {entry.status === "RECOGNIZED" || entry.status === "UNPROCESSED" ? (
                  <div className={styles.introActions}>
                    <Button onPress={() => void act(entry.id, "accept")}>Accept as idea</Button>
                    <Button onPress={() => void act(entry.id, "dismiss")} variant="tertiary">
                      Dismiss
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <form className={styles.introActions} onSubmit={(event) => void pasteText(event)}>
          <FormField htmlFor="inbox-text" label="Note">
            <textarea
              id="inbox-text"
              onChange={(event) => setText(event.target.value)}
              rows={3}
              value={text}
            />
          </FormField>
          <Button type="submit">Add note</Button>
        </form>
        <form className={styles.introActions} onSubmit={(event) => void pasteLink(event)}>
          <TextField label="Paste a link" name="url" onChange={setUrl} type="url" value={url} />
          <Button type="submit">Paste link</Button>
        </form>
        {error ? <p role="alert">{error}</p> : null}
      </div>
    </TripShell>
  );
}
