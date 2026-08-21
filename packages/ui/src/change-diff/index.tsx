"use client";

import { Button, Dialog, StatusLabel } from "../primitives/index.js";

import styles from "./change-diff.module.css";

export interface ChangeDiffView {
  readonly changed: readonly string[];
  readonly impact: string;
  readonly kept: readonly string[];
  readonly uncertainty?: readonly string[];
  readonly why: readonly string[];
}

export interface ChangeDiffProps {
  readonly applicable?: boolean;
  readonly diff: ChangeDiffView;
  readonly onAdjust?: () => void;
  readonly onApply?: () => void;
  readonly onDismiss?: () => void;
  readonly stale?: boolean;
  readonly summary: string;
}

export function ChangeDiff({
  applicable = true,
  diff,
  onAdjust,
  onApply,
  onDismiss,
  stale = false,
  summary,
}: ChangeDiffProps) {
  return (
    <section aria-labelledby="proposal-title" className={styles.panel}>
      <div className={styles.header}>
        <h2 className={styles.title} id="proposal-title">
          {summary}
        </h2>
        {stale ? (
          <StatusLabel tone="warning">The trip changed since this suggestion</StatusLabel>
        ) : (
          <StatusLabel>Suggested</StatusLabel>
        )}
      </div>
      {stale ? (
        <p className={styles.copy} role="status">
          Review the updated proposal before applying it.
        </p>
      ) : null}
      <div className={styles.columns}>
        <section aria-labelledby="kept-title">
          <h3 className={styles.sectionTitle} id="kept-title">
            Kept
          </h3>
          <ul className={styles.list}>
            {diff.kept.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="changed-title">
          <h3 className={styles.sectionTitle} id="changed-title">
            Changed
          </h3>
          <ul className={styles.list}>
            {diff.changed.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        </section>
      </div>
      <section aria-labelledby="why-title">
        <h3 className={styles.sectionTitle} id="why-title">
          Why
        </h3>
        <ul className={styles.list}>
          {diff.why.map((entry) => (
            <li key={entry}>{entry}</li>
          ))}
        </ul>
      </section>
      <p className={styles.impact}>
        <strong>Impact.</strong> {diff.impact}
      </p>
      {diff.uncertainty && diff.uncertainty.length > 0 ? (
        <p className={styles.copy}>Uncertainty: {diff.uncertainty.join(" ")}</p>
      ) : null}
      <div className={styles.actions}>
        {onApply ? (
          <Dialog
            title="Apply this change?"
            trigger={
              <Button isDisabled={stale || !applicable} type="button">
                Apply
              </Button>
            }
          >
            <p className={styles.copy}>
              This updates the official trip. You can undo it from history afterwards.
            </p>
            <Button onPress={onApply} type="button">
              Apply to official trip
            </Button>
          </Dialog>
        ) : null}
        {onAdjust ? (
          <Button onPress={onAdjust} type="button" variant="secondary">
            Adjust
          </Button>
        ) : null}
        {onDismiss ? (
          <Button onPress={onDismiss} type="button" variant="tertiary">
            Dismiss
          </Button>
        ) : null}
      </div>
    </section>
  );
}
