"use client";

import { Button, FocusShell, FormField, TextField } from "@ambla/ui";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

import { requestJson } from "../../lib/api";
import { rememberPendingGuestClaim } from "../../lib/guest-claim";
import styles from "../page.module.css";

export default function JoinRoute() {
  return (
    <Suspense fallback={<p>Opening share link.</p>}>
      <JoinPage />
    </Suspense>
  );
}

function JoinPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [displayName, setDisplayName] = useState("");
  const [code, setCode] = useState(searchParams.get("code") ?? "");
  const [error, setError] = useState<string | undefined>();
  const token = searchParams.get("token") ?? undefined;

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await requestJson<{ detail?: string; tripId?: string }>("/v1/join", {
      body: JSON.stringify({
        displayName,
        ...(code.trim() ? { code: code.trim() } : {}),
        ...(token ? { token } : {}),
      }),
      method: "POST",
    });
    if (!result.ok || !result.data.tripId) {
      setError(
        typeof result.data.detail === "string"
          ? result.data.detail
          : "This share link is no longer available.",
      );
      return;
    }
    rememberPendingGuestClaim(result.data.tripId);
    router.replace(`/trips/${result.data.tripId}`);
  }

  return (
    <FocusShell title="Join this trip">
      <div className={styles.page}>
        <p className={styles.lede}>
          You can join without an account. Choose a nickname now; you can claim an Ambla account
          later without losing what you add.
        </p>
        <form className={styles.introActions} onSubmit={(event) => void join(event)}>
          <TextField
            isRequired
            label="Nickname"
            name="displayName"
            onChange={setDisplayName}
            value={displayName}
          />
          {token ? null : (
            <TextField isRequired label="Share code" name="code" onChange={setCode} value={code} />
          )}
          <Button type="submit">Join trip</Button>
        </form>
        {error ? <p role="alert">{error}</p> : null}
        <FormField label="Already have an account?">
          <a href="/trips/new">Sign in and this trip will still be yours.</a>
        </FormField>
      </div>
    </FocusShell>
  );
}
