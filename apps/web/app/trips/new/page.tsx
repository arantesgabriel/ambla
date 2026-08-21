"use client";

import { Button, Dialog, FormField, GlobalShell, Stack, StatusLabel, TextField } from "@ambla/ui";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

import { apiUrl, readJson, requestJson } from "../../../lib/api";
import {
  clearPendingGuestClaim,
  readPendingGuestClaim,
  rememberPendingGuestClaim,
} from "../../../lib/guest-claim";
import {
  clearTripDraft,
  parseTripDraft,
  readTripDraft,
  writeTripDraft,
} from "../../../lib/trip-draft";
import styles from "./page.module.css";

interface AuthMethods {
  google: boolean;
  magicLink: boolean;
  password: boolean;
}

interface CurrentUser {
  displayName?: string;
  id?: string;
}

export default function NewTripPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [email, setEmail] = useState("");
  const [magicLinkStatus, setMagicLinkStatus] = useState<string | undefined>();
  const [methods, setMethods] = useState<AuthMethods>({
    google: false,
    magicLink: true,
    password: false,
  });
  const [currentUser, setCurrentUser] = useState<CurrentUser | undefined>();
  const [intent, setIntent] = useState("");
  const [understanding, setUnderstanding] = useState<{
    destination?: string;
    questions?: string[];
    startDate?: string;
    understanding?: string;
  }>();

  const draft = useMemo(() => {
    try {
      return parseTripDraft({
        name,
        ...(destination.trim() ? { destination } : {}),
        ...(endDate.trim() ? { endDate } : {}),
        ...(startDate.trim() ? { startDate } : {}),
      });
    } catch {
      return undefined;
    }
  }, [destination, endDate, name, startDate]);

  useEffect(() => {
    const restored = readTripDraft();
    if (!restored) {
      return;
    }
    setName(restored.name);
    setDestination(restored.destination ?? "");
    setStartDate(restored.startDate ?? "");
    setEndDate(restored.endDate ?? "");
  }, []);

  useEffect(() => {
    if (draft) {
      writeTripDraft(draft);
      setError(undefined);
    }
  }, [draft]);

  useEffect(() => {
    void readJson<AuthMethods>("/v1/auth/methods")
      .then(setMethods)
      .catch(() => undefined);
    void readJson<CurrentUser>("/v1/me")
      .then(async (user) => {
        if (user.id) {
          setCurrentUser(user);
          const pendingTripId = readPendingGuestClaim();
          if (pendingTripId) {
            clearPendingGuestClaim();
            const claim = await requestJson<{ status?: string }>(
              `/v1/trips/${pendingTripId}/claim`,
              { method: "POST" },
            );
            if (
              claim.ok &&
              (claim.data.status === "claimed" || claim.data.status === "no-guest-session")
            ) {
              router.replace(`/trips/${pendingTripId}`);
            } else {
              rememberPendingGuestClaim(pendingTripId);
            }
          }
        }
      })
      .catch(() => undefined);
  }, [router]);

  function persistDraft() {
    try {
      const next = parseTripDraft({
        name,
        ...(destination.trim() ? { destination } : {}),
        ...(endDate.trim() ? { endDate } : {}),
        ...(startDate.trim() ? { startDate } : {}),
      });
      writeTripDraft(next);
      setError(undefined);
      return next;
    } catch {
      setError("Add a trip name to see the plan take shape.");
      return undefined;
    }
  }

  async function requestMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    persistDraft();
    const response = await readJson<{ detail?: string }>("/v1/auth/magic-link", {
      body: JSON.stringify({
        callbackURL: `${window.location.origin}/trips/new`,
        email,
      }),
      method: "POST",
    });
    setMagicLinkStatus(
      response.detail ?? "If that email can receive mail, we sent a sign-in link.",
    );
  }

  async function saveSignedInTrip() {
    const next = persistDraft();
    if (!next) {
      return;
    }
    const result = await requestJson<{ id: string }>("/v1/trips", {
      body: JSON.stringify(next),
      method: "POST",
    });
    if (result.ok && result.data.id) {
      clearTripDraft();
      router.push(`/trips/${result.data.id}/itinerary`);
    }
  }

  async function continueWithGoogle() {
    persistDraft();
    const response = await fetch(apiUrl("/v1/auth/sign-in/social"), {
      body: JSON.stringify({
        callbackURL: `${window.location.origin}/trips/new`,
        provider: "google",
      }),
      credentials: "include",
      headers: { "content-type": "application/json" },
      method: "POST",
    });
    const payload = (await response.json()) as { url?: string };
    if (payload.url) {
      window.location.assign(payload.url);
    }
  }

  return (
    <GlobalShell activeGlobal="home">
      <div className={styles.page}>
        <Stack gap={6}>
          <div>
            <StatusLabel tone="neutral">Private draft</StatusLabel>
            <h1 className={styles.title}>Start with what you already know</h1>
            <p className={styles.lede}>
              Name the trip, add a destination if you have one, and keep dates optional. You will
              only create an account when you want to save it.
            </p>
          </div>

          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              persistDraft();
            }}
          >
            <TextField label="Trip name" name="name" onChange={setName} isRequired value={name} />
            <TextField
              label="Destination"
              name="destination"
              onChange={setDestination}
              value={destination}
            />
            <div className={styles.dates}>
              <FormField htmlFor="start-date" label="Start date">
                <input
                  className={styles.dateInput}
                  id="start-date"
                  onChange={(event) => setStartDate(event.target.value)}
                  type="date"
                  value={startDate}
                />
              </FormField>
              <FormField htmlFor="end-date" label="End date">
                <input
                  className={styles.dateInput}
                  id="end-date"
                  onChange={(event) => setEndDate(event.target.value)}
                  type="date"
                  value={endDate}
                />
              </FormField>
            </div>
            {error ? <p className={styles.error}>{error}</p> : null}
          </form>

          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              void requestJson<{
                understanding?: {
                  destination?: string;
                  questions?: string[];
                  startDate?: string;
                  understanding?: string;
                };
              }>("/v1/ambla/plan", {
                body: JSON.stringify({ intent }),
                method: "POST",
              }).then((result) => {
                if (result.ok) {
                  setUnderstanding(result.data.understanding);
                }
              });
            }}
          >
            <TextField
              label="Describe the trip"
              name="intent"
              onChange={setIntent}
              value={intent}
            />
            <Button type="submit" variant="secondary">
              Plan with Ambla
            </Button>
          </form>
          {understanding ? (
            <section aria-labelledby="ambla-intent" className={styles.preview}>
              <h2 className={styles.previewTitle} id="ambla-intent">
                {understanding.destination ?? "Trip intent"}
              </h2>
              <p className={styles.previewCopy}>
                {understanding.understanding ??
                  "Ambla understood this trip before you save an account."}
                {understanding.startDate ? ` · ${understanding.startDate}` : ""}
              </p>
              {understanding.questions && understanding.questions.length > 0 ? (
                <ul>
                  {understanding.questions.map((entry) => (
                    <li key={entry}>{entry}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          {draft ? (
            <section aria-labelledby="draft-value" className={styles.preview}>
              <h2 className={styles.previewTitle} id="draft-value">
                {draft.name}
              </h2>
              <p className={styles.previewCopy}>
                {draft.destination ?? "Destination still open"}
                {draft.startDate || draft.endDate
                  ? ` · ${draft.startDate ?? "Dates not set"}–${draft.endDate ?? "open"}`
                  : " · Dates not set"}
              </p>
            </section>
          ) : null}

          {currentUser?.id ? (
            <Stack gap={4}>
              <p className={styles.ready}>
                Signed in as {currentUser.displayName}. Your draft is ready to become a private
                trip.
              </p>
              <Button onPress={() => void saveSignedInTrip()} type="button">
                Save trip
              </Button>
            </Stack>
          ) : (
            <Dialog
              title="Save this trip"
              trigger={
                <Button onPress={() => persistDraft()} type="button">
                  Save trip
                </Button>
              }
            >
              <p>Use Google or a Magic Link. AMBLA does not use passwords.</p>
              <Stack gap={4}>
                {methods.google ? (
                  <Button onPress={() => void continueWithGoogle()} variant="secondary">
                    Continue with Google
                  </Button>
                ) : null}
                <form onSubmit={(event) => void requestMagicLink(event)}>
                  <TextField
                    label="Email"
                    name="email"
                    onChange={setEmail}
                    type="email"
                    value={email}
                  />
                  <Button type="submit">Email me a sign-in link</Button>
                </form>
                {magicLinkStatus ? <p role="status">{magicLinkStatus}</p> : null}
              </Stack>
            </Dialog>
          )}
        </Stack>
      </div>
    </GlobalShell>
  );
}
