"use client";

import { useEffect, useState, type ReactNode } from "react";

import { loadOfflineIdentity } from "../lib/api";
import {
  bindBrowserOfflineStorage,
  OFFLINE_MUTATION_DETAIL,
  OFFLINE_READ_DETAIL,
} from "../lib/offline-cache";
import styles from "./offline.module.css";

export function OfflineRoot({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | undefined>();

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
      setMessage(OFFLINE_MUTATION_DETAIL);
    }

    window.addEventListener("ambla:offline-read", showOffline);
    window.addEventListener("ambla:offline-mutation", showMutation);
    window.addEventListener("offline", showOffline);
    window.addEventListener("online", hideIfOnline);
    if (!navigator.onLine) {
      showOffline();
    }
    return () => {
      window.removeEventListener("ambla:offline-read", showOffline);
      window.removeEventListener("ambla:offline-mutation", showMutation);
      window.removeEventListener("offline", showOffline);
      window.removeEventListener("online", hideIfOnline);
    };
  }, []);

  return (
    <>
      {message ? (
        <p className={styles.banner} role="status">
          {message}
        </p>
      ) : null}
      {children}
    </>
  );
}
