"use client";

import { useEffect, useState, type ReactNode } from "react";

import { loadOfflineIdentity, TRIP_CONFLICT_DETAIL } from "../lib/api";
import {
  fetchExperienceContext,
  navigateToIdentityRecovery,
  signOutRegisteredUser,
} from "../lib/auth";
import {
  bindBrowserOfflineStorage,
  OFFLINE_MUTATION_DETAIL,
  OFFLINE_READ_DETAIL,
} from "../lib/offline-cache";
import styles from "./offline.module.css";

export function OfflineRoot({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | undefined>();
  const [tripConflict, setTripConflict] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    bindBrowserOfflineStorage();
    void loadOfflineIdentity();
    void fetchExperienceContext().then((context) => {
      setRegistered(context?.registration === "REGISTERED");
    });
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
      setRegistered(false);
      navigateToIdentityRecovery(typeof detail?.returnTo === "string" ? detail.returnTo : "/home");
    }

    window.addEventListener("ambla:offline-read", showOffline);
    window.addEventListener("ambla:offline-mutation", showMutation);
    window.addEventListener("ambla:trip-conflict", showTripConflict);
    window.addEventListener("ambla:identity-lost", recoverIdentity);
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
      window.removeEventListener("offline", showOffline);
      window.removeEventListener("online", hideIfOnline);
    };
  }, []);

  async function signOut() {
    setSigningOut(true);
    const signedOut = await signOutRegisteredUser();
    if (!signedOut) {
      setMessage("We couldn't sign you out. Check your connection and try again.");
      setSigningOut(false);
    }
  }

  return (
    <>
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
      {registered ? (
        <div className={styles.sessionActions}>
          <button disabled={signingOut} onClick={() => void signOut()} type="button">
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      ) : null}
      {children}
    </>
  );
}
