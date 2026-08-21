"use client";

import { useEffect, useState } from "react";

import { Button, StatusLabel, TextField } from "../primitives/index.js";

import styles from "./privacy.module.css";

export interface PrivacyCategoryView {
  readonly id: string;
  readonly legalBasis: string;
  readonly purpose: string;
  readonly retention: string;
  readonly title: string;
}

export interface PrivacyRightsViewProps {
  readonly categories: readonly PrivacyCategoryView[];
  readonly displayName: string;
  readonly error?: string | undefined;
  readonly onCorrect: (displayName: string) => void;
  readonly onDelete: () => void;
  readonly onExport: () => void;
  readonly pending?: boolean;
  readonly purgeDueAt?: string | undefined;
}

export function PrivacyRightsView({
  categories,
  displayName,
  error,
  onCorrect,
  onDelete,
  onExport,
  pending = false,
  purgeDueAt,
}: PrivacyRightsViewProps) {
  const [name, setName] = useState(displayName);
  useEffect(() => {
    setName(displayName);
  }, [displayName]);

  return (
    <div className={styles.privacy}>
      <section aria-labelledby="privacy-title">
        <p className={styles.kicker} id="privacy-kicker">
          Privacy
        </p>
        <h1 className={styles.title} id="privacy-title">
          Your data, your rights
        </h1>
        <p className={styles.copy}>
          Access, correct, export, or delete the personal data AMBLA holds. Deletion records a
          30-day purge. Operational logs stay for 30 days and never include tokens, precise
          location, or private Ambla text.
        </p>
      </section>
      <form
        className={styles.actions}
        onSubmit={(event) => {
          event.preventDefault();
          onCorrect(name);
        }}
      >
        <TextField label="Display name" name="displayName" onChange={setName} value={name} />
        <div className={styles.buttons}>
          <Button isPending={pending} type="submit" variant="secondary">
            Save name
          </Button>
          <Button isPending={pending} onPress={onExport} type="button" variant="secondary">
            Export my data
          </Button>
          <Button isPending={pending} onPress={onDelete} type="button" variant="destructive">
            Delete my account
          </Button>
        </div>
      </form>
      {error ? (
        <p className={styles.copy} role="alert">
          {error}
        </p>
      ) : null}
      {purgeDueAt ? (
        <StatusLabel tone="warning">Primary data purge scheduled for {purgeDueAt}</StatusLabel>
      ) : null}
      <section aria-labelledby="inventory-title">
        <h2 className={styles.subtitle} id="inventory-title">
          What we process
        </h2>
        <ul className={styles.list}>
          {categories.map((category) => (
            <li key={category.id}>
              <p className={styles.itemTitle}>{category.title}</p>
              <p className={styles.copy}>{category.purpose}</p>
              <p className={styles.meta}>{category.legalBasis}</p>
              <p className={styles.meta}>{category.retention}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
