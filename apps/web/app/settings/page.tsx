"use client";

import { FocusShell, GlobalShell, Link, PrivacyRightsView, Stack } from "@ambla/ui";
import type { CurrentUser, PersonalDataExport, PrivacyInventory } from "@ambla/contracts";
import { useEffect, useState } from "react";

import { requestJson } from "../../lib/api";
import { useIdentity } from "../identity-context";
import { VisitorProductContinuation } from "../session-identity";
import homeStyles from "../home/page.module.css";

export default function SettingsPage() {
  const identity = useIdentity();
  const [displayName, setDisplayName] = useState("");
  const [categories, setCategories] = useState<PrivacyInventory["categories"]>([]);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const [purgeDueAt, setPurgeDueAt] = useState<string | undefined>();

  useEffect(() => {
    if (identity.registration !== "REGISTERED") return;
    void Promise.all([
      requestJson<CurrentUser>("/v1/me"),
      requestJson<PrivacyInventory>("/v1/privacy/inventory"),
    ]).then(([me, inventory]) => {
      if (inventory.ok) setCategories(inventory.data.categories);
      if (me.ok) setDisplayName(me.data.displayName);
    });
  }, [identity.registration]);

  if (identity.registration === "unknown") {
    return (
      <FocusShell title="Account">
        <p role="status">Checking this browser’s session.</p>
      </FocusShell>
    );
  }

  if (identity.registration === "VISITOR") {
    return (
      <FocusShell title="Account">
        <VisitorProductContinuation />
      </FocusShell>
    );
  }

  if (identity.registration === "GUEST") {
    return (
      <GlobalShell activeGlobal="home">
        <div className={homeStyles.page}>
          <Stack gap={4}>
            <h1>This browser is a guest</h1>
            <p>
              Guest is not a full account. You can sign out of this device from the chrome. Privacy
              inventory, export, and deletion belong to a registered account.
            </p>
            <Link href="/privacy">Privacy</Link>
          </Stack>
        </div>
      </GlobalShell>
    );
  }

  return (
    <GlobalShell activeGlobal="home">
      <div className={homeStyles.page}>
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
      </div>
    </GlobalShell>
  );
}
