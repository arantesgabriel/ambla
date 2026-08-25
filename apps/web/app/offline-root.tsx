"use client";

import { ShellSessionProvider } from "@ambla/ui";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { loadOfflineIdentity, TRIP_CONFLICT_DETAIL } from "../lib/api";
import {
  fetchExperienceContext,
  completeContextualOnboarding,
  navigateToIdentityRecovery,
  readEntryIntent,
  signOutCurrentGuestDevice,
  signOutRegisteredUser,
} from "../lib/auth";
import {
  bindBrowserOfflineStorage,
  OFFLINE_MUTATION_DETAIL,
  OFFLINE_READ_DETAIL,
} from "../lib/offline-cache";
import { IdentityProvider } from "./identity-context";
import styles from "./offline.module.css";
import { SessionIdentity } from "./session-identity";

export function OfflineRoot({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | undefined>();
  const [tripConflict, setTripConflict] = useState(false);
  const [registration, setRegistration] = useState<
    "VISITOR" | "GUEST" | "REGISTERED" | "unknown"
  >("unknown");
  const [displayName, setDisplayName] = useState<string | undefined>();
  const [signingOut, setSigningOut] = useState(false);
  const [onboarding, setOnboarding] = useState<
    | { intent: ReturnType<typeof readEntryIntent>; steps: readonly string[]; version: number }
    | undefined
  >();
  const onboardingHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    bindBrowserOfflineStorage();
    void loadOfflineIdentity();
    const intent = readEntryIntent();
    function refreshExperience(nextIntent: ReturnType<typeof readEntryIntent>) {
      void fetchExperienceContext(nextIntent).then((context) => {
        setRegistration(context?.registration ?? "VISITOR");
        setDisplayName(
          context?.registration === "REGISTERED" ? context.actor.user.displayName : undefined,
        );
        if (
          process.env.NEXT_PUBLIC_PROGRESSIVE_IDENTITY === "true" &&
          context?.registration !== "VISITOR" &&
          context?.onboarding.required
        ) {
          setOnboarding({
            intent: nextIntent,
            steps: context.onboarding.requiredSteps,
            version: context.onboarding.currentVersion,
          });
        }
      });
    }
    refreshExperience(intent);
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js");
    }

    function showOffline() {
      setMessage(OFFLINE_READ_DETAIL);
      try {
        sessionStorage.setItem("ambla.was-offline", "1");
      } catch {
        // Ignore quota/privacy errors.
      }
    }

    function hideIfOnline() {
      if (navigator.onLine) {
        setMessage(undefined);
        try {
          if (sessionStorage.getItem("ambla.was-offline")) {
            sessionStorage.removeItem("ambla.was-offline");
            window.location.reload();
          }
        } catch {
          window.location.reload();
        }
      }
    }

    function showMutation() {
      setTripConflict(false);
      setMessage(OFFLINE_MUTATION_DETAIL);
    }

    function showTripConflict(event: Event) {
      const detail = (event as CustomEvent<{ message?: string }>).detail;
      setTripConflict(true);
      setMessage(detail?.message ?? TRIP_CONFLICT_DETAIL);
    }

    function recoverIdentity(event: Event) {
      const detail = (event as CustomEvent<{ returnTo?: unknown }>).detail;
      setRegistration("VISITOR");
      setDisplayName(undefined);
      navigateToIdentityRecovery(typeof detail?.returnTo === "string" ? detail.returnTo : "/home");
    }

    function identityEstablished(event: Event) {
      const detail = (event as CustomEvent<{ intent?: ReturnType<typeof readEntryIntent> }>).detail;
      refreshExperience(detail?.intent ?? readEntryIntent());
    }

    window.addEventListener("ambla:offline-read", showOffline);
    window.addEventListener("ambla:offline-mutation", showMutation);
    window.addEventListener("ambla:trip-conflict", showTripConflict);
    window.addEventListener("ambla:identity-lost", recoverIdentity);
    window.addEventListener("ambla:identity-established", identityEstablished);
    window.addEventListener("offline", showOffline);
    window.addEventListener("online", hideIfOnline);
    if (!navigator.onLine) {
      showOffline();
    }
    return () => {
      window.removeEventListener("ambla:offline-read", showOffline);
      window.removeEventListener("ambla:offline-mutation", showMutation);
      window.removeEventListener("ambla:trip-conflict", showTripConflict);
      window.removeEventListener("ambla:identity-lost", recoverIdentity);
      window.removeEventListener("ambla:identity-established", identityEstablished);
      window.removeEventListener("offline", showOffline);
      window.removeEventListener("online", hideIfOnline);
    };
  }, []);

  useEffect(() => {
    if (onboarding) onboardingHeading.current?.focus();
  }, [onboarding]);

  async function signOut() {
    setSigningOut(true);
    const signedOut = await signOutRegisteredUser();
    if (!signedOut) {
      setMessage("We couldn't sign you out. Check your connection and try again.");
      setSigningOut(false);
    }
  }

  async function signOutGuest() {
    setSigningOut(true);
    const signedOut = await signOutCurrentGuestDevice();
    if (!signedOut) {
      setMessage("We couldn't sign this device out. Check your connection and try again.");
      setSigningOut(false);
    }
  }

  async function continueFromOnboarding() {
    if (!onboarding) return;
    const completed = await completeContextualOnboarding(onboarding.intent, onboarding.version);
    if (completed) {
      setOnboarding(undefined);
      return;
    }
    setMessage("We couldn't save your progress. Try again when your connection is stable.");
  }

  return (
    <IdentityProvider
      value={{
        displayName,
        registration,
        signOutGuest,
        signOutUser: signOut,
        signingOut,
      }}
    >
      <ShellSessionProvider session={<SessionIdentity />}>
        {message ? (
          <div className={styles.banner} role={tripConflict ? "alert" : "status"}>
            <span>{message}</span>
            {tripConflict ? (
              <button onClick={() => window.location.reload()} type="button">
                Review latest trip
              </button>
            ) : null}
          </div>
        ) : null}
        {onboarding ? (
          <div className={styles.onboardingBackdrop}>
            <section
              aria-labelledby="contextual-onboarding-title"
              aria-modal="true"
              className={styles.onboardingDialog}
              role="dialog"
            >
              <h2 id="contextual-onboarding-title" ref={onboardingHeading} tabIndex={-1}>
                {onboarding.intent === "accept-invite"
                  ? "Plan together, in the same trip"
                  : "This trip stays with this browser"}
              </h2>
              {onboarding.steps.includes("identity-continuity") ? (
                <p>
                  You can plan now as a guest. Registering later keeps this work instead of
                  restarting it.
                </p>
              ) : null}
              {onboarding.steps.includes("guest-trip-basics") ? (
                <p>
                  This is your one recoverable guest-created Trip. Trips you join do not count
                  toward it.
                </p>
              ) : null}
              {onboarding.steps.includes("shared-trip-basics") ? (
                <p>
                  Your nickname is how companions recognize you here; it is not an account
                  credential.
                </p>
              ) : null}
              <button onClick={() => void continueFromOnboarding()} type="button">
                Continue to trip
              </button>
            </section>
          </div>
        ) : null}
        {children}
      </ShellSessionProvider>
    </IdentityProvider>
  );
}
