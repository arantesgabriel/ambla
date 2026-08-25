"use client";

import { Button, TextField } from "@ambla/ui";
import { MailCheck } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import {
  beginGoogleSignIn,
  fetchAuthMethods,
  requestMagicLink,
  type AuthMethods,
} from "../../../lib/auth";
import styles from "./auth-panel.module.css";

type PanelState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { detail: string; email: string; kind: "sent"; resending: boolean }
  | { kind: "oauth-redirecting" }
  | { kind: "oauth-error" }
  | { detail: string; kind: "error" };

export interface AuthPanelProps {
  /** Same-origin path the traveler should land on after authenticating. */
  returnTo: string;
}

/**
 * Reusable passwordless authentication surface: Google OAuth when configured
 * plus email Magic Link. Deliberately never distinguishes new from existing
 * accounts and never mentions passwords.
 */
export function AuthPanel({ returnTo }: AuthPanelProps) {
  const [methods, setMethods] = useState<AuthMethods>({
    google: false,
    magicLink: true,
    password: false,
  });
  const [email, setEmail] = useState("");
  const [state, setState] = useState<PanelState>({ kind: "idle" });
  const sentHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    void fetchAuthMethods()
      .then(setMethods)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (state.kind === "sent") {
      sentHeadingRef.current?.focus();
    }
  }, [state.kind]);

  async function submitMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) {
      return;
    }
    setState({ kind: "submitting" });
    const result = await requestMagicLink(email.trim(), returnTo);
    if (!result.ok) {
      setState({ detail: result.detail, kind: "error" });
      return;
    }
    setState({ detail: result.detail, email: email.trim(), kind: "sent", resending: false });
  }

  async function resend() {
    if (state.kind !== "sent") {
      return;
    }
    setState({ ...state, resending: true });
    const result = await requestMagicLink(state.email, returnTo);
    if (!result.ok) {
      setState({ detail: result.detail, kind: "error" });
      return;
    }
    setState({ detail: result.detail, email: state.email, kind: "sent", resending: false });
  }

  async function continueWithGoogle() {
    setState({ kind: "oauth-redirecting" });
    const redirected = await beginGoogleSignIn(returnTo);
    if (!redirected) {
      setState({ kind: "oauth-error" });
    }
  }

  if (state.kind === "sent") {
    return (
      <div className={styles.panel} data-panel-state="sent">
        <div aria-hidden="true" className={styles.sentIcon}>
          <MailCheck size={22} strokeWidth={1.8} />
        </div>
        <h2 className={styles.stateTitle} ref={sentHeadingRef} tabIndex={-1}>
          Check your email
        </h2>
        <p className={styles.stateBody} role="status">
          {state.detail}
        </p>
        <p className={styles.stateHint}>
          The link signs you in here, in this browser. It can take a minute to arrive.
        </p>
        <div className={styles.sentActions}>
          <Button
            isPending={state.resending}
            onPress={() => void resend()}
            type="button"
            variant="secondary"
          >
            {state.resending ? "Sending again…" : "Send it again"}
          </Button>
          <Button onPress={() => setState({ kind: "idle" })} type="button" variant="tertiary">
            Use a different email
          </Button>
        </div>
      </div>
    );
  }

  const busy = state.kind === "submitting" || state.kind === "oauth-redirecting";

  return (
    <div className={styles.panel} data-panel-state={state.kind}>
      {methods.google ? (
        <>
          <Button
            isDisabled={busy}
            isPending={state.kind === "oauth-redirecting"}
            onPress={() => void continueWithGoogle()}
            type="button"
            variant="secondary"
          >
            {state.kind === "oauth-redirecting" ? "Opening Google…" : "Continue with Google"}
          </Button>
          <p aria-hidden="true" className={styles.divider}>
            <span>or</span>
          </p>
        </>
      ) : null}
      <form className={styles.form} onSubmit={(event) => void submitMagicLink(event)}>
        <TextField
          autoComplete="email"
          description="We'll send a sign-in link. Continuing creates or continues your account — no password."
          isRequired
          label="Email"
          name="email"
          onChange={setEmail}
          type="email"
          value={email}
        />
        <Button isDisabled={busy} isPending={state.kind === "submitting"} type="submit">
          {state.kind === "submitting" ? "Sending link…" : "Continue with email"}
        </Button>
      </form>
      {state.kind === "error" ? (
        <p className={styles.errorNote} role="alert">
          {state.detail}
        </p>
      ) : null}
      {state.kind === "oauth-error" ? (
        <p className={styles.errorNote} role="alert">
          Google sign-in didn&apos;t start. You can try again or continue with email.
        </p>
      ) : null}
    </div>
  );
}
