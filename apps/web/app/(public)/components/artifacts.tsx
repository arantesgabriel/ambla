"use client";

import {
  ArrowRight,
  CalendarCheck,
  CloudRain,
  Clock,
  Footprints,
  MapPin,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";

import styles from "./artifacts.module.css";

function classes(...values: Array<string | undefined | false>): string {
  return values.filter(Boolean).join(" ");
}

/*
 * Public Product Artifacts.
 *
 * Editorial representations of real Ambla surfaces, used for storytelling.
 * They crop content and omit controls, but never distort domain semantics:
 * Booking ≠ TripItem · Confirmed ≠ Fixed · Flexible ≠ Unspecified ·
 * Estimated = uncertainty, not "suggested by Ambla".
 */

interface ArtifactFrameProps {
  children: ReactNode;
  className?: string | undefined;
  kicker: string;
  label: string;
}

function ArtifactFrame({ children, className, kicker, label }: ArtifactFrameProps) {
  return (
    <figure aria-label={label} className={classes(styles.artifact, className)}>
      <figcaption className={styles.kicker}>{kicker}</figcaption>
      {children}
    </figure>
  );
}

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */

export interface TimelineArtifactProps {
  /** When true, the flexible item settles into its afternoon slot. */
  active?: boolean | undefined;
  className?: string | undefined;
}

/**
 * A cropped itinerary day. The confirmed booking is the stable anchor; the
 * flexible activity is the row that can move. When activated, the flexible
 * row settles later in the day while the booking never moves.
 */
export function TimelineArtifact({ active = true, className }: TimelineArtifactProps) {
  return (
    <ArtifactFrame
      className={className}
      kicker="Itinerary · Wednesday, day 3 · Lisbon"
      label="Itinerary preview for a day in Lisbon"
    >
      <ol className={styles.timeline}>
        <li className={classes(styles.row, styles.rowAnchor)}>
          <span className={styles.time}>09:30</span>
          <span className={styles.rowBody}>
            <span className={styles.rowTitle}>Alfama walking tour</span>
            <span className={styles.rowMeta}>
              <CalendarCheck aria-hidden="true" size={14} strokeWidth={1.9} />
              Booked · Fixed time
            </span>
          </span>
          <span className={styles.rowPrice}>€24 · Confirmed</span>
        </li>
        <li aria-hidden="true" className={styles.connector}>
          <Footprints aria-hidden="true" size={13} strokeWidth={1.8} />
          12 min walk
        </li>
        <li className={classes(styles.row, styles.rowFlexible, active && styles.rowSettled)}>
          <span className={styles.time}>{active ? "15:00" : "—"}</span>
          <span className={styles.rowBody}>
            <span className={styles.rowTitle}>Museu do Azulejo</span>
            <span className={styles.rowMeta}>Flexible · fits after lunch</span>
          </span>
          <span className={styles.rowPrice}>~€10 · Estimated</span>
        </li>
        <li className={classes(styles.row, styles.rowFree)}>
          <span className={styles.time}>17:30</span>
          <span className={styles.rowBody}>
            <span className={styles.rowTitle}>Free time</span>
            <span className={styles.rowMeta}>Kept on purpose</span>
          </span>
        </li>
      </ol>
    </ArtifactFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Booking                                                             */
/* ------------------------------------------------------------------ */

export interface BookingArtifactProps {
  className?: string | undefined;
}

/** A confirmed booking presented as the trip's stable anchor. */
export function BookingArtifact({ className }: BookingArtifactProps) {
  return (
    <ArtifactFrame
      className={className}
      kicker="Booking"
      label="Confirmed flight booking used as a trip anchor"
    >
      <div className={styles.booking}>
        <p className={styles.bookingRoute}>
          LIS <ArrowRight aria-hidden="true" size={16} strokeWidth={2} /> FCO
        </p>
        <p className={styles.bookingMeta}>Sat 21 Sep · 10:05 · TP 1234</p>
        <p className={styles.bookingSource}>Confirmed · from your booking email</p>
      </div>
    </ArtifactFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Today                                                               */
/* ------------------------------------------------------------------ */

export interface TodayArtifactProps {
  /** When true, the day advances once: NEXT becomes NOW. */
  advanced?: boolean | undefined;
  className?: string | undefined;
}

/** Today's low-attention hierarchy: NOW, then NEXT. */
export function TodayArtifact({ advanced = false, className }: TodayArtifactProps) {
  return (
    <ArtifactFrame
      className={className}
      kicker="Today · Rome"
      label="Today view showing what is happening now and what comes next"
    >
      <div aria-live="off" className={styles.today}>
        <div className={classes(styles.todayBlock, advanced && styles.todayBlockDone)}>
          <p className={styles.todayLabel}>{advanced ? "Done" : "Now"}</p>
          <p className={styles.todayTitle}>Colosseum tour</p>
          <p className={styles.todayMeta}>
            <Clock aria-hidden="true" size={14} strokeWidth={1.9} />
            until 12:30 · ticket in trip
          </p>
        </div>
        <div className={classes(styles.todayBlock, advanced && styles.todayBlockNow)}>
          <p className={styles.todayLabel}>{advanced ? "Now" : "Next"}</p>
          <p className={styles.todayTitle}>Lunch in Trastevere</p>
          <p className={styles.todayMeta}>
            <Footprints aria-hidden="true" size={14} strokeWidth={1.9} />
            18 min away · no rush
          </p>
        </div>
      </div>
    </ArtifactFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Suggestion → Proposed Change                                        */
/* ------------------------------------------------------------------ */

export interface SuggestionArtifactProps {
  className?: string | undefined;
  /** When true, the suggestion expands into a full Proposed Change. */
  proposed?: boolean | undefined;
}

/**
 * Ambla suggestion becoming a Proposed Change: what is kept, what changes,
 * and the traveler decision. Never applies itself.
 */
export function SuggestionArtifact({ className, proposed = true }: SuggestionArtifactProps) {
  return (
    <ArtifactFrame
      className={className}
      kicker={proposed ? "Ambla · Proposed change" : "Ambla · Suggestion"}
      label="Ambla proposes a change; the traveler decides"
    >
      <div className={styles.suggestion}>
        <p className={styles.suggestionLead}>
          <CloudRain aria-hidden="true" size={15} strokeWidth={1.9} />
          Rain expected at 16:00 — swap the viewpoint for the tile museum?
        </p>
        <div className={classes(styles.proposal, proposed && styles.proposalOpen)}>
          <dl className={styles.diff}>
            <div className={classes(styles.diffRow, styles.diffKept)}>
              <dt>Kept</dt>
              <dd>Dinner booking · 20:00 · unchanged</dd>
            </div>
            <div className={classes(styles.diffRow, styles.diffChanged)}>
              <dt>Changed</dt>
              <dd>Miradouro sunset → Museu do Azulejo (indoors)</dd>
            </div>
          </dl>
          <p
            aria-label="The decision stays with you: apply, adjust or dismiss"
            className={styles.decision}
          >
            <span className={styles.decisionChipPrimary}>Apply</span>
            <span className={styles.decisionChip}>Adjust</span>
            <span className={styles.decisionChip}>Dismiss</span>
          </p>
        </div>
      </div>
    </ArtifactFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Collaboration                                                       */
/* ------------------------------------------------------------------ */

export interface CollaborationArtifactProps {
  /** When true, the new contribution has entered the shared context. */
  arrived?: boolean | undefined;
  className?: string | undefined;
}

/** A companion's contribution entering the shared trip. */
export function CollaborationArtifact({ arrived = true, className }: CollaborationArtifactProps) {
  return (
    <ArtifactFrame
      className={className}
      kicker="Shared trip · 3 travelers"
      label="A travel companion adds an idea to the shared trip"
    >
      <div className={styles.collab}>
        <div aria-hidden="true" className={styles.presence}>
          <span className={styles.avatar}>Y</span>
          <span className={styles.avatar}>M</span>
          <span className={styles.avatar}>R</span>
        </div>
        <div className={classes(styles.contribution, arrived && styles.contributionIn)}>
          <p className={styles.contributionTitle}>
            <Users aria-hidden="true" size={14} strokeWidth={1.9} />
            Marta added an idea
          </p>
          <p className={styles.contributionBody}>Sunset at Miradouro da Graça</p>
          <p className={styles.contributionMeta}>❤️ Must-see · no account needed</p>
        </div>
      </div>
    </ArtifactFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Road Journey                                                        */
/* ------------------------------------------------------------------ */

export interface JourneyArtifactProps {
  /** Emphasizes time-ahead once the road-journey story is in view. */
  ahead?: boolean | undefined;
  className?: string | undefined;
}

/** Road journey smart stop: ahead on the route, not merely nearby. */
export function JourneyArtifact({ ahead = true, className }: JourneyArtifactProps) {
  return (
    <ArtifactFrame
      className={className}
      kicker="Road journey · ahead on your route"
      label="A worthwhile stop ahead on the route, with time ahead and detour cost"
    >
      <div className={styles.journey} data-ahead={ahead || undefined}>
        <p className={styles.journeyTitle}>
          <MapPin aria-hidden="true" size={15} strokeWidth={1.9} />
          Padaria in Óbidos
        </p>
        <dl className={styles.journeyFacts}>
          <div className={styles.journeyAhead}>
            <dt>Ahead</dt>
            <dd>22 min</dd>
          </div>
          <div>
            <dt>Detour</dt>
            <dd>+4 min</dd>
          </div>
          <div>
            <dt>Open</dt>
            <dd>until 18:00</dd>
          </div>
        </dl>
      </div>
    </ArtifactFrame>
  );
}
