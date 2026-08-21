"use client";

import { GlobalShell, Link, PrivacyRightsView } from "@ambla/ui";
import type { CurrentUser, PersonalDataExport, PrivacyInventory } from "@ambla/contracts";
import { useEffect, useState } from "react";

import { requestJson } from "../../lib/api";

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

  if (session === "loading") {
    return (
      <GlobalShell>
        <p>Loading privacy settings.</p>
      </GlobalShell>
    );
  }

  if (session === "anon") {
    return (
      <GlobalShell>
        <PrivacyRightsView
          categories={categories}
          displayName=""
          error="Sign in to correct, export, or delete your data."
          onCorrect={() => undefined}
          onDelete={() => undefined}
          onExport={() => undefined}
        />
      </GlobalShell>
    );
  }

  return (
    <GlobalShell>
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
      <p>
        <Link href="/">Back home</Link>
      </p>
    </GlobalShell>
  );
}
