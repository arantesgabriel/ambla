import { Button, Link, StatusLabel, TripShell } from "@ambla/ui";

import styles from "./page.module.css";

export default function HomePage() {
  return (
    <TripShell
      activeTrip="overview"
      headerActions={
        <>
          <Button variant="tertiary">Search</Button>
          <Button variant="secondary">Share</Button>
        </>
      }
      tripContext="May 12–18 · 3 travelers"
      tripName="Lisbon together"
    >
      <div className={styles.page}>
        <section className={styles.introduction} aria-labelledby="overview-title">
          <div className={styles.introCopy}>
            <StatusLabel tone="neutral">Private trip</StatusLabel>
            <h1 className={styles.title} id="overview-title">
              A week with room to wander.
            </h1>
            <p className={styles.lede}>
              Keep the reservations that matter, shape the days together, and leave space for the
              city to surprise you.
            </p>
          </div>
          <div className={styles.introActions}>
            <Button>Continue planning</Button>
            <Link href="/trips/current/itinerary">View itinerary</Link>
          </div>
        </section>

        <section className={styles.tripFacts} aria-label="Trip summary">
          <div>
            <p className={styles.factLabel}>Where</p>
            <p className={styles.factValue}>Lisbon, Portugal</p>
          </div>
          <div>
            <p className={styles.factLabel}>When</p>
            <p className={styles.factValue}>May 12–18</p>
          </div>
          <div>
            <p className={styles.factLabel}>Travelers</p>
            <p className={styles.factValue}>You, Ana and Leo</p>
          </div>
        </section>

        <section className={styles.nextSection} aria-labelledby="next-title">
          <div>
            <h2 className={styles.sectionTitle} id="next-title">
              Start with what is already certain
            </h2>
            <p className={styles.sectionCopy}>
              Add confirmed bookings first. They become anchors without making every part of the
              trip fixed.
            </p>
          </div>
          <Link href="/trips/current/bookings" variant="button">
            Add a booking
          </Link>
        </section>
      </div>
    </TripShell>
  );
}
