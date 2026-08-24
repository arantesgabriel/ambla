"use client";

import { Button, TextField } from "@ambla/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";

import { requestJson } from "../../../lib/api";
import {
  fetchCurrentUser,
  fetchExperienceContext,
  rememberEntryIntent,
  type CurrentUserSummary,
} from "../../../lib/auth";
import { rememberPendingGuestClaim } from "../../../lib/guest-claim";
import { PublicContainer } from "../components/public-shell";
import { Reveal } from "../components/reveal";
import { inviteErrorCopy } from "./invite-error";
import styles from "./page.module.css";

export default function JoinRoute() {
  return (
    <Suspense fallback={null}>
      <JoinPage />
    </Suspense>
  );
}

/**
 * Invite / guest entry. Joining never requires an account: a nickname plus a
 * share link or code is enough, and contributions can be claimed later after
 * authenticating. Existing users can sign in first and come straight back.
 */
function JoinPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? undefined;
  const [displayName, setDisplayName] = useState("");
  const [code, setCode] = useState(searchParams.get("code") ?? "");
  const [error, setError] = useState<string | undefined>();
  const [joining, setJoining] = useState(false);
  const [currentUser, setCurrentUser] = useState<CurrentUserSummary | undefined>();
  const [currentGuest, setCurrentGuest] = useState(false);

  useEffect(() => {
    void fetchCurrentUser().then(setCurrentUser);
    void fetchExperienceContext("accept-invite").then((context) =>
      setCurrentGuest(context?.registration === "GUEST"),
    );
  }, []);

  const search = searchParams.toString();
  const loginHref = `/login?returnTo=${encodeURIComponent(`/join${search ? `?${search}` : ""}`)}`;

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setJoining(true);
    setError(undefined);
    const result = await requestJson<{
      detail?: string;
      outcome?: "created" | "reused";
      sessionEstablished?: boolean;
      tripId?: string;
    }>("/v1/join", {
      body: JSON.stringify({
        displayName,
        ...(code.trim() ? { code: code.trim() } : {}),
        ...(token ? { token } : {}),
      }),
      method: "POST",
    });
    setJoining(false);
    if (!result.ok || !result.data.tripId) {
      setError(inviteErrorCopy(result.data.detail, result.status));
      return;
    }
    if (result.data.sessionEstablished) {
      rememberPendingGuestClaim(result.data.tripId);
    }
    rememberEntryIntent("accept-invite");
    window.dispatchEvent(
      new CustomEvent("ambla:identity-established", { detail: { intent: "accept-invite" } }),
    );
    router.replace(`/trips/${result.data.tripId}`);
  }

  return (
    <div className={styles.page}>
      <PublicContainer className={styles.layout}>
        <div className={styles.card}>
          <Reveal
            as="h1"
            className={styles.title}
            distance="var(--motion-distance-sm)"
            mode="mount"
          >
            Join this trip
          </Reveal>
          <Reveal as="p" className={styles.lede} delay={1} mode="mount">
            {currentUser
              ? `You're signed in as ${currentUser.displayName ?? "a traveler"} — pick the name your travel companions will see.`
              : currentGuest
                ? "This invite will join the Trip with the Guest identity already in this browser, without losing your other Trips."
              : "No account needed. Pick a nickname now; if you create an account later, everything you added stays yours."}
          </Reveal>

          <Reveal delay={3} mode="mount">
            <form className={styles.form} onSubmit={(event) => void join(event)}>
              <TextField
                autoComplete="nickname"
                isRequired
                label="Nickname"
                name="displayName"
                onChange={setDisplayName}
                value={displayName}
              />
              {token ? null : (
                <TextField
                  description="It's in the invite your travel companion shared."
                  isRequired
                  label="Share code"
                  name="code"
                  onChange={setCode}
                  value={code}
                />
              )}
              <Button isPending={joining} type="submit">
                {joining ? "Joining…" : "Join trip"}
              </Button>
            </form>
          </Reveal>

          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}

          {currentUser ? null : (
            <p className={styles.altPath}>
              Already have an account? <Link href={loginHref}>Log in</Link> and this trip — and
              anything you add — will still be yours.
            </p>
          )}
        </div>
      </PublicContainer>
    </div>
  );
}
