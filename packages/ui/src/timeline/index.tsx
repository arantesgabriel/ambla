"use client";

import { CircleDot, Clock3, MapPin, Moon, Ticket, TrainFront, Utensils } from "lucide-react";

import styles from "./timeline.module.css";

export type TimelineRowView =
  | {
      date?: string;
      destinationName?: string;
      id: string;
      kind: "day";
      ordinal: number;
      title: string;
    }
  | {
      dayId?: string;
      durationMinutes?: number;
      endTime?: string;
      id: string;
      kind: "item";
      position: number;
      startTime?: string;
      status: "IDEA" | "PLANNED" | "CONFIRMED" | "COMPLETED" | "SKIPPED";
      title: string;
      type:
        | "PLACE"
        | "RESTAURANT"
        | "LODGING"
        | "ACTIVITY"
        | "EVENT"
        | "TRANSPORT"
        | "CUSTOM"
        | "FREE_TIME";
    }
  | {
      dayId?: string;
      distanceLabel?: string;
      durationLabel?: string;
      fromItemId: string;
      id: string;
      kind: "travel";
      provenanceLabel: string;
      title: "Travel";
      toItemId: string;
    }
  | {
      id: "unplaced";
      kind: "unplaced";
      title: "Unplaced";
    };

const typeIcons = {
  ACTIVITY: Ticket,
  CUSTOM: CircleDot,
  EVENT: Ticket,
  FREE_TIME: Clock3,
  LODGING: Moon,
  PLACE: MapPin,
  RESTAURANT: Utensils,
  TRANSPORT: TrainFront,
} as const;

const typeLabels: Record<keyof typeof typeIcons, string> = {
  ACTIVITY: "Activity",
  CUSTOM: "Custom",
  EVENT: "Event",
  FREE_TIME: "Free time",
  LODGING: "Lodging",
  PLACE: "Place",
  RESTAURANT: "Restaurant",
  TRANSPORT: "Transport",
};

const statusLabels = {
  COMPLETED: "Done",
  CONFIRMED: "Confirmed",
  IDEA: "Idea",
  PLANNED: "Planned",
  SKIPPED: "Skipped",
} as const;

function classes(...values: Array<string | undefined | false>): string {
  return values.filter(Boolean).join(" ");
}

export interface TimelineProps {
  onSelect?: (selection: { dayId?: string; itemId?: string }) => void;
  rows: readonly TimelineRowView[];
  selectedDayId?: string;
  selectedItemId?: string;
}

export function Timeline({ onSelect, rows, selectedDayId, selectedItemId }: TimelineProps) {
  return (
    <ol className={styles.timeline} aria-label="Trip timeline">
      {rows.map((row) => {
        if (row.kind === "day" || row.kind === "unplaced") {
          const selected = row.kind === "day" && row.id === selectedDayId;
          return (
            <li
              className={classes(styles.day, selected && styles.selected)}
              key={`${row.kind}-${row.id}`}
            >
              <button
                className={styles.dayButton}
                onClick={() => onSelect?.(row.kind === "day" ? { dayId: row.id } : {})}
                type="button"
              >
                <span className={styles.dayTitle}>{row.title}</span>
                {row.kind === "day" ? (
                  <span className={styles.dayMeta}>
                    {[row.date ?? "Date not set", row.destinationName].filter(Boolean).join(" · ")}
                  </span>
                ) : (
                  <span className={styles.dayMeta}>Ideas and items not yet placed on a day</span>
                )}
              </button>
            </li>
          );
        }

        if (row.kind === "travel") {
          return (
            <li className={styles.item} key={row.id}>
              <p className={styles.travel}>
                <span className={styles.itemTitle}>{row.title}</span>
                <span className={styles.itemMeta}>
                  {[row.durationLabel, row.distanceLabel, row.provenanceLabel]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </p>
            </li>
          );
        }

        const Icon = typeIcons[row.type];
        const selected = row.id === selectedItemId;
        return (
          <li className={classes(styles.item, selected && styles.selected)} key={row.id}>
            <button
              aria-current={selected ? "true" : undefined}
              className={styles.itemButton}
              onClick={() =>
                onSelect?.({ ...(row.dayId ? { dayId: row.dayId } : {}), itemId: row.id })
              }
              type="button"
            >
              <span className={styles.marker} data-status={row.status} />
              <Icon aria-hidden="true" className={styles.icon} size={18} strokeWidth={1.8} />
              <span className={styles.itemBody}>
                <span className={styles.itemTitle}>{row.title}</span>
                <span className={styles.itemMeta}>
                  {[
                    typeLabels[row.type],
                    statusLabels[row.status],
                    row.startTime && row.endTime
                      ? `${row.startTime}–${row.endTime}`
                      : row.startTime,
                    row.durationMinutes ? `${row.durationMinutes} min` : undefined,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
