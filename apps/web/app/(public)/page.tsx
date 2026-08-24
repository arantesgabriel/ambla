"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";

import { requestJson } from "../../lib/api";
import {
  BookingArtifact,
  CollaborationArtifact,
  JourneyArtifact,
  SuggestionArtifact,
  TimelineArtifact,
  TodayArtifact,
} from "./components/artifacts";
import {
  PublicAction,
  PublicContainer,
  PublicCTAGroup,
  PublicSection,
} from "./components/public-shell";
import { Reveal, useInView } from "./components/reveal";
import styles from "./page.module.css";

interface CurrentUser {
  id?: string;
}

/**
 * Public landing page.
 *
 * Authenticated travelers are returned to the product at /home; marketing
 * never sits between them and their trip. Session lives on the API origin,
 * so the check is a client-side /v1/me probe.
 */
export default function LandingPage() {
  const router = useRouter();

  useEffect(() => {
    void requestJson<CurrentUser>("/v1/me").then((result) => {
      if (result.ok && result.data.id) {
        router.replace("/home");
      }
    });
  }, [router]);

  return (
    <>
      <Hero />
      <ProblemSection />
      <ModelSection />
      <StorySection />
      <TrustSection />
      <FinalCTASection />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Hero — Promise                                                      */
/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <PublicSection aria-labelledby="hero-title" className={styles.hero}>
      <PublicContainer className={styles.heroLayout}>
        <div className={styles.heroCopy}>
          <Reveal
            as="h1"
            className={styles.heroTitle}
            distance="var(--motion-distance-sm)"
            id="hero-title"
            mode="mount"
          >
            Travel better, <em>not faster.</em>
          </Reveal>
          <Reveal as="p" className={styles.heroLede} delay={2} mode="mount">
            Ambla turns your ideas, bookings and the people you travel with into a trip that
            actually works — while you plan it and while you live it.
          </Reveal>
          <Reveal delay={2} mode="mount">
            <PublicCTAGroup>
              <PublicAction href="/trips/new" size="large" variant="primary">
                Plan a trip
              </PublicAction>
              <PublicAction href="/#how-it-works" variant="quiet">
                See how it works
              </PublicAction>
            </PublicCTAGroup>
          </Reveal>
        </div>
        <div className={styles.heroStage}>
          <Reveal className={styles.heroPrimaryArtifact} delay={4} mode="mount" variant="settle">
            <TimelineArtifact active />
          </Reveal>
          <Reveal className={styles.heroBooking} delay={6} mode="mount" variant="settle">
            <BookingArtifact className={styles.heroBookingTilt} />
          </Reveal>
          <Reveal className={styles.heroCollab} delay={7} mode="mount" variant="settle">
            <CollaborationArtifact arrived className={styles.heroCollabTilt} />
          </Reveal>
        </div>
      </PublicContainer>
    </PublicSection>
  );
}

/* ------------------------------------------------------------------ */
/* Problem — fragmented travel                                         */
/* ------------------------------------------------------------------ */

const fragments = [
  {
    angle: "-5deg",
    label: "Flight confirmation",
    source: "somewhere in email",
    x: "-46%",
    y: "-32%",
  },
  { angle: "4deg", label: "Saved places", source: "a maps list", x: "40%", y: "-40%" },
  { angle: "-3deg", label: "“Places we can't miss”", source: "a notes app", x: "-40%", y: "30%" },
  { angle: "6deg", label: "47 new messages", source: "the group chat", x: "42%", y: "26%" },
  { angle: "-7deg", label: "Departure gate changed", source: "an airline app", x: "2%", y: "-56%" },
] as const;

function ProblemSection() {
  const { inView, ref } = useInView<HTMLDivElement>();

  return (
    <PublicSection aria-labelledby="problem-title" surface="muted">
      <PublicContainer className={styles.problemLayout}>
        <div className={styles.problemCopy}>
          <h2 className={styles.sectionTitle} id="problem-title">
            Right now, your trip lives everywhere except in one place.
          </h2>
          <p className={styles.sectionLede}>
            Bookings in email. Ideas in notes. Places in maps. Decisions buried in the group chat.
            When plans change, nothing agrees with anything else.
          </p>
        </div>
        <div className={styles.convergeStage} ref={ref}>
          {fragments.map((fragment, index) => (
            <p
              className={styles.fragment}
              data-converged={inView || undefined}
              key={fragment.label}
              style={
                {
                  "--fragment-angle": fragment.angle,
                  "--fragment-delay": `calc(${index} * var(--motion-stagger))`,
                  "--fragment-index": index,
                  "--fragment-stack": `calc((${index} - 2) * 3.35rem)`,
                  "--fragment-x": fragment.x,
                  "--fragment-y": fragment.y,
                } as CSSProperties
              }
            >
              <span className={styles.fragmentLabel}>{fragment.label}</span>
              <span className={styles.fragmentSource}>{fragment.source}</span>
            </p>
          ))}
          <p className={styles.convergeCaption} data-converged={inView || undefined}>
            One trip. Five apps. Zero agreement.
          </p>
        </div>
      </PublicContainer>
    </PublicSection>
  );
}

/* ------------------------------------------------------------------ */
/* Ambla model — how it works                                          */
/* ------------------------------------------------------------------ */

const modelPoints = [
  {
    body: "Confirmed bookings hold the day in place. Everything else arranges itself around what cannot move.",
    title: "Bookings are anchors",
  },
  {
    body: "Fixed and flexible are explicit. A flexible afternoon is a plan, not a gap — and free time is kept on purpose.",
    title: "Fixed and flexible, honestly",
  },
  {
    body: "Every fact shows where it came from: confirmed by you, estimated, or suggested by Ambla. No silent guesses.",
    title: "You always see the source",
  },
] as const;

function ModelSection() {
  const { inView, ref } = useInView<HTMLDivElement>();

  return (
    <PublicSection aria-labelledby="model-title" id="how-it-works">
      <PublicContainer className={styles.modelLayout}>
        <div className={styles.modelCopy}>
          <h2 className={styles.sectionTitle} id="model-title">
            One place where the trip holds together.
          </h2>
          <dl className={styles.modelPoints}>
            {modelPoints.map((point) => (
              <div className={styles.modelPoint} key={point.title}>
                <dt>{point.title}</dt>
                <dd>{point.body}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={styles.modelStage} ref={ref}>
          <TimelineArtifact active={inView} />
          <p className={styles.stageCaption}>
            The booked tour never moves. The flexible museum finds its slot around it.
          </p>
        </div>
      </PublicContainer>
    </PublicSection>
  );
}

/* ------------------------------------------------------------------ */
/* Product story — Live · Move · Adapt · Share                         */
/* ------------------------------------------------------------------ */

function LiveBeat() {
  const { inView, ref } = useInView<HTMLDivElement>();
  const [advanced, setAdvanced] = useState(false);

  useEffect(() => {
    if (!inView) {
      return;
    }
    const timer = window.setTimeout(() => setAdvanced(true), 1400);
    return () => window.clearTimeout(timer);
  }, [inView]);

  return (
    <div className={styles.beat} ref={ref}>
      <div className={styles.beatCopy}>
        <h3 className={styles.beatTitle}>On the day, Ambla gets quiet.</h3>
        <p className={styles.beatBody}>
          Today shows what is happening now and what comes next — nothing more. No feed, no score,
          no noise while you are actually traveling.
        </p>
      </div>
      <div className={styles.beatStage}>
        <TodayArtifact advanced={advanced} />
      </div>
    </div>
  );
}

function StorySection() {
  const { inView: moveInView, ref: moveRef } = useInView<HTMLDivElement>();
  const { inView: adaptInView, ref: adaptRef } = useInView<HTMLDivElement>();
  const { inView: shareInView, ref: shareRef } = useInView<HTMLDivElement>();

  return (
    <PublicSection aria-labelledby="story-title" surface="muted">
      <PublicContainer>
        <div className={styles.storyIntro}>
          <h2 className={styles.sectionTitle} id="story-title">
            Useful before the trip. Calm during it.
          </h2>
        </div>

        <div className={styles.beats}>
          <LiveBeat />

          <div className={styles.beat} data-flip="" ref={moveRef}>
            <div className={styles.beatCopy}>
              <h3 className={styles.beatTitle}>On the road, it looks ahead — not just nearby.</h3>
              <p className={styles.beatBody}>
                A road journey surfaces stops that are worth it: how far ahead, how small the
                detour, and whether they will still be open when you pass.
              </p>
            </div>
            <div className={styles.beatStage}>
              <JourneyArtifact ahead={moveInView} />
            </div>
          </div>

          <div className={styles.beat} ref={adaptRef}>
            <div className={styles.beatCopy}>
              <h3 className={styles.beatTitle}>When plans change, you see exactly what changes.</h3>
              <p className={styles.beatBody}>
                Ambla proposes a change and shows what is kept and what moves. It never rewrites
                your trip on its own — applying it is always your decision.
              </p>
            </div>
            <div className={styles.beatStage}>
              <SuggestionArtifact proposed={adaptInView} />
            </div>
          </div>

          <div className={styles.beat} data-flip="" ref={shareRef}>
            <div className={styles.beatCopy}>
              <h3 className={styles.beatTitle}>
                Everyone contributes. Nobody needs an account first.
              </h3>
              <p className={styles.beatBody}>
                Invite companions with a link. They can add ideas and priorities as guests, and
                claim their contributions later if they create an account.
              </p>
            </div>
            <div className={styles.beatStage}>
              <CollaborationArtifact arrived={shareInView} />
            </div>
          </div>
        </div>
      </PublicContainer>
    </PublicSection>
  );
}

/* ------------------------------------------------------------------ */
/* Trust                                                               */
/* ------------------------------------------------------------------ */

function TrustSection() {
  return (
    <PublicSection aria-labelledby="trust-title" surface="sage">
      <PublicContainer className={styles.trustLayout}>
        <h2 className={styles.trustTitle} id="trust-title">
          Ambla suggests. You decide.
        </h2>
        <div className={styles.trustPoints}>
          <p className={styles.trustPoint}>
            Trips are private by default and shared only by your invitation.
          </p>
          <p className={styles.trustPoint}>
            Ambla is a companion, not an autopilot — every change it proposes waits for you.
          </p>
          <p className={styles.trustPoint}>
            And the trip stays useful without any of it: your itinerary is yours, with or without
            suggestions.
          </p>
        </div>
      </PublicContainer>
    </PublicSection>
  );
}

/* ------------------------------------------------------------------ */
/* Final CTA                                                           */
/* ------------------------------------------------------------------ */

function FinalCTASection() {
  return (
    <PublicSection aria-labelledby="closing-title">
      <PublicContainer className={styles.closingLayout}>
        <h2 className={styles.closingTitle} id="closing-title">
          Start with what you already know.
        </h2>
        <p className={styles.closingLede}>
          A name is enough. Add bookings, ideas and people as they come — you only create an account
          when you want to keep it.
        </p>
        <PublicCTAGroup align="center">
          <PublicAction href="/trips/new" size="large" variant="primary">
            Plan a trip
          </PublicAction>
          <PublicAction href="/login" variant="quiet">
            Log in
          </PublicAction>
        </PublicCTAGroup>
      </PublicContainer>
    </PublicSection>
  );
}
