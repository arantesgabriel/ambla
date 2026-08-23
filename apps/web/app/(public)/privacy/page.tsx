"use client";

import { PrivacyRightsView } from "@ambla/ui";
import type { CurrentUser, PersonalDataExport, PrivacyInventory } from "@ambla/contracts";
import Link from "next/link";
import { useEffect, useState } from "react";

import { requestJson } from "../../../lib/api";
import { PublicContainer } from "../components/public-shell";
import styles from "./page.module.css";

/**
 * Public privacy & data-rights page. Content-first: legal/trust information
 * with minimal decoration; signed-in travelers can exercise their rights
 * (correct, export, delete) right here.
 */
export default function PrivacyPage() {
  const [displayName, setDisplayName] = useState("");
  const [categories, setCategories] = useState<PrivacyInventory["categories"]>([]);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const [purgeDueAt, setPurgeDueAt] = useState<string | undefined>();
  const [session, setSession] = useState<"loading" | "anon" | "ready">("loading");

  useEffect(() => {
    void Promise.all([
      requestJson<CurrentUser>("/v1/me"),
      requestJson<PrivacyInventory>("/v1/privacy/inventory"),
    ]).then(([me, inventory]) => {
      if (inventory.ok) {
        setCategories(inventory.data.categories);
      }
      if (me.ok) {
        setDisplayName(me.data.displayName);
        setSession("ready");
      } else {
        setSession("anon");
      }
    });
  }, []);

  return (
    <div className={styles.page}>
      <PublicContainer size="readable">
        <header className={styles.header}>
          <h1 className={styles.title}>Privacy and your data</h1>
          <p className={styles.lede}>
            Trips are private by default. You can review, correct, export and delete your data —
            here, not by writing a support email.
          </p>
        </header>

        {session === "loading" ? (
          <p className={styles.status} role="status">
            Loading privacy settings.
          </p>
        ) : session === "anon" ? (
          <PrivacyRightsView
            categories={categories}
            displayName=""
            error="Sign in to correct, export, or delete your data."
            onCorrect={() => undefined}
            onDelete={() => undefined}
            onExport={() => undefined}
          />
        ) : (
          <PrivacyRightsView
            categories={categories}
            displayName={displayName}
            error={error}
            onCorrect={(next) => {
              setPending(true);
              setError(undefined);
              void requestJson<CurrentUser>("/v1/me", {
                body: JSON.stringify({ displayName: next }),
                method: "PATCH",
              }).then((result) => {
                setPending(false);
                if (result.ok) {
                  setDisplayName(result.data.displayName);
                } else {
                  setError("We could not update that name.");
                }
              });
            }}
            onDelete={() => {
              setPending(true);
              setError(undefined);
              void requestJson<{ purgeDueAt?: string }>("/v1/me/deletion-requests", {
                method: "POST",
              }).then((result) => {
                setPending(false);
                if (result.ok && result.data.purgeDueAt) {
                  setPurgeDueAt(new Date(result.data.purgeDueAt).toLocaleDateString());
                } else {
                  setError("We could not record that deletion request.");
                }
              });
            }}
            onExport={() => {
              setPending(true);
              setError(undefined);
              void requestJson<PersonalDataExport>("/v1/me/export").then((result) => {
                setPending(false);
                if (!result.ok) {
                  setError("We could not export your data.");
                  return;
                }
                const blob = new Blob([JSON.stringify(result.data, null, 2)], {
                  type: "application/json",
                });
                const href = URL.createObjectURL(blob);
                const anchor = document.createElement("a");
                anchor.href = href;
                anchor.download = "ambla-data-export.json";
                anchor.click();
                URL.revokeObjectURL(href);
              });
            }}
            pending={pending}
            purgeDueAt={purgeDueAt}
          />
        )}

        <p className={styles.backLink}>
          {session === "ready" ? (
            <Link href="/home">Back to your trips</Link>
          ) : (
            <Link href="/">Back to the start</Link>
          )}
        </p>
      </PublicContainer>
    </div>
  );
}
