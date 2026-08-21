"use client";

import { useEffect, useState, type ReactNode } from "react";

import { loadOfflineIdentity, TRIP_CONFLICT_DETAIL } from "../lib/api";
import {
  bindBrowserOfflineStorage,
  OFFLINE_MUTATION_DETAIL,
  OFFLINE_READ_DETAIL,
} from "../lib/offline-cache";
import styles from "./offline.module.css";

export function OfflineRoot({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | undefined>();
  const [tripConflict, setTripConflict] = useState(false);

  useEffect(() => {
    bindBrowserOfflineStorage();
    void loadOfflineIdentity();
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

    window.addEventListener("ambla:offline-read", showOffline);
    window.addEventListener("ambla:offline-mutation", showMutation);
    window.addEventListener("ambla:trip-conflict", showTripConflict);
    window.addEventListener("offline", showOffline);
    window.addEventListener("online", hideIfOnline);
    if (!navigator.onLine) {
      showOffline();
    }
    return () => {
      window.removeEventListener("ambla:offline-read", showOffline);
      window.removeEventListener("ambla:offline-mutation", showMutation);
      window.removeEventListener("ambla:trip-conflict", showTripConflict);
      window.removeEventListener("offline", showOffline);
      window.removeEventListener("online", hideIfOnline);
    };
  }, []);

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
      {children}
    </>
  );
}
