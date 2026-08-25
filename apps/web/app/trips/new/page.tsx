"use client";

import type { ExperienceContextContract } from "@ambla/contracts";
import { Button, Dialog, FocusShell, FormField, Stack, StatusLabel, TextField } from "@ambla/ui";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { AuthPanel } from "../../(public)/components/auth-panel";
import {
  cancelAdditionalTripIntent,
  fetchExperienceContext,
  preserveAdditionalTripIntent,
  rememberEntryIntent,
  restoreAdditionalTripIntent,
} from "../../../lib/auth";
import { requestJson } from "../../../lib/api";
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
  const [currentUser, setCurrentUser] = useState<CurrentUser | undefined>();
  const [intent, setIntent] = useState("");
  const [guestName, setGuestName] = useState("");
  const [savingGuest, setSavingGuest] = useState(false);
  const [gatePersistence, setGatePersistence] = useState<"idle" | "saving" | "ready" | "error">(
    "idle",
  );
  const [experience, setExperience] = useState<ExperienceContextContract | undefined>();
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
    if (process.env.NEXT_PUBLIC_PROGRESSIVE_IDENTITY !== "true") return;
    void restoreAdditionalTripIntent().then((restored) => {
      if (!restored) return;
      setName(restored.draft.name);
      setDestination(restored.draft.destination ?? "");
      setStartDate(restored.draft.startDate ?? "");
      setEndDate(restored.draft.endDate ?? "");
      writeTripDraft(restored.draft);
      setGatePersistence("ready");
    });
  }, []);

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
    void fetchExperienceContext("plan-trip").then(setExperience);
    void requestJson<CurrentUser>("/v1/me")
      .then((result) => result.data)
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

  const additionalTripGateRequired = Boolean(
    experience?.capabilities?.some(
      (capability) =>
        capability.id === "CREATE_TRIP" && capability.state === "REGISTRATION_REQUIRED",
    ),
  );
  const guestPersistAvailable = Boolean(
    experience?.capabilities?.some(
      (capability) => capability.id === "PERSIST_FIRST_TRIP" && capability.state === "AVAILABLE",
    ),
  );

  async function prepareSave() {
    const next = persistDraft();
    if (!next || !additionalTripGateRequired) return;
    setGatePersistence("saving");
    const preserved = await preserveAdditionalTripIntent(next);
    setGatePersistence(preserved ? "ready" : "error");
  }

  async function cancelGate() {
    await cancelAdditionalTripIntent();
    setGatePersistence("idle");
    router.push(experience?.destination ?? "/trips");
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
      rememberEntryIntent("plan-trip");
      clearTripDraft();
      window.dispatchEvent(
        new CustomEvent("ambla:identity-established", { detail: { intent: "plan-trip" } }),
      );
      router.push(`/trips/${result.data.id}/itinerary`);
    }
  }

  async function saveGuestTrip() {
    const next = persistDraft();
    const isExistingGuest = experience?.registration === "GUEST";
    if (!next || (!isExistingGuest && !guestName.trim()) || savingGuest) {
      if (!isExistingGuest && !guestName.trim()) setError("Add your name to continue as a guest.");
      return;
    }
    setSavingGuest(true);
    const result = await requestJson<{ id?: string; detail?: string }>(
      isExistingGuest ? "/v1/trips" : "/v1/guest/trips",
      {
        body: JSON.stringify({
          ...next,
          ...(isExistingGuest ? {} : { displayName: guestName.trim() }),
        }),
        headers: { "idempotency-key": crypto.randomUUID() },
        method: "POST",
      },
    );
    if (result.ok && result.data.id) {
      clearTripDraft();
      router.push(`/trips/${result.data.id}/itinerary`);
      return;
    }
    setSavingGuest(false);
    setError(
      typeof result.data.detail === "string"
        ? result.data.detail
        : "We couldn't save this trip. Your draft is still here—try again.",
    );
  }

  return (
    <FocusShell title="Start with what you already know">
      <div className={styles.page}>
        <Stack gap={6}>
          <div>
            <StatusLabel tone="neutral">Private draft</StatusLabel>
            <p className={styles.lede}>
              Name the trip, add a destination if you have one, and keep dates optional.
              {process.env.NEXT_PUBLIC_PROGRESSIVE_IDENTITY === "true" &&
              (guestPersistAvailable || experience?.registration === "GUEST")
                ? " You can save it as a guest in this browser, then register later when it helps."
                : " Sign in or create an account to save it — guest save is not offered unless that capability is available."}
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
            {experience?.registration === "GUEST" ? (
              <p className={styles.previewCopy}>
                Manual planning stays available, including when Ambla asks you to register for more
                suggestions.
              </p>
            ) : null}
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
                <Button onPress={() => void prepareSave()} type="button">
                  Save trip
                </Button>
              }
            >
              <Stack gap={4}>
                {process.env.NEXT_PUBLIC_PROGRESSIVE_IDENTITY === "true" &&
                (guestPersistAvailable || experience?.registration === "GUEST") ? (
                  additionalTripGateRequired ? (
                    <>
                      <p>
                        Register to create another Trip. Your current Trip and this draft stay in
                        place.
                      </p>
                      {gatePersistence === "saving" ? (
                        <p role="status">Saving your draft securely…</p>
                      ) : gatePersistence === "error" ? (
                        <Stack gap={3}>
                          <p className={styles.error} role="alert">
                            We couldn&apos;t secure this draft yet. Try again before registering.
                          </p>
                          <Button onPress={() => void prepareSave()} type="button" variant="secondary">
                            Try again
                          </Button>
                        </Stack>
                      ) : null}
                      <Button onPress={() => void cancelGate()} type="button" variant="tertiary">
                        Cancel and return to my Trip
                      </Button>
                    </>
                  ) : experience?.registration === "GUEST" ? (
                    <>
                      <p>
                        Create your recoverable Guest Trip with the identity already in this browser.
                      </p>
                      <Button
                        isDisabled={savingGuest}
                        onPress={() => void saveGuestTrip()}
                        type="button"
                      >
                        {savingGuest ? "Saving…" : "Create guest trip"}
                      </Button>
                      <p className={styles.divider}>Or register now</p>
                    </>
                  ) : (
                    <>
                      <p>
                        Keep this private Trip in this browser. You can register later without
                        starting over.
                      </p>
                      <TextField
                        label="Your name"
                        name="guest-name"
                        onChange={setGuestName}
                        value={guestName}
                      />
                      <Button
                        isDisabled={savingGuest}
                        onPress={() => void saveGuestTrip()}
                        type="button"
                      >
                        {savingGuest ? "Saving…" : "Continue as guest"}
                      </Button>
                      <p className={styles.divider}>Or sign in now</p>
                    </>
                  )
                ) : (
                  <p>
                    Sign in or create an account to save this trip. Saving as a guest is not
                    available right now.
                  </p>
                )}
                {!additionalTripGateRequired || gatePersistence === "ready" ? (
                  <AuthPanel
                    returnTo={
                      additionalTripGateRequired
                        ? "/trips/new?resume=additional-trip"
                        : "/trips/new"
                    }
                  />
                ) : null}
              </Stack>
            </Dialog>
          )}
        </Stack>
      </div>
    </FocusShell>
  );
}
