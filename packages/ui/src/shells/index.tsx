"use client";

import { Home, Plus, Route } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import { Link as AriaLink } from "react-aria-components";

import styles from "./shells.module.css";

const ShellSessionContext = createContext<ReactNode>(undefined);

export function ShellSessionProvider({
  children,
  session,
}: {
  children: ReactNode;
  session?: ReactNode;
}) {
  return <ShellSessionContext.Provider value={session}>{children}</ShellSessionContext.Provider>;
}

function AccountSession({ session }: { session: ReactNode }) {
  if (!session) return null;
  return (
    <div aria-label="Account" className={styles.accountSession} role="group">
      {session}
    </div>
  );
}

interface SkipLinkProps {
  targetId: string;
}

function SkipLink({ targetId }: SkipLinkProps) {
  function focusTarget() {
    document.getElementById(targetId)?.focus();
  }

  return (
    <a className={styles.skipLink} href={`#${targetId}`} onClick={focusTarget}>
      Skip to main content
    </a>
  );
}

export type GlobalDestination = "home" | "trips";

export interface GlobalShellProps {
  activeGlobal?: GlobalDestination;
  children?: ReactNode;
  headerActions?: ReactNode;
  session?: ReactNode;
}

interface GlobalNavigationProps {
  activeGlobal: GlobalDestination | undefined;
  mode: "desktop" | "mobile";
  session?: ReactNode;
}

function GlobalNavigation({ activeGlobal, mode, session }: GlobalNavigationProps) {
  const isMobile = mode === "mobile";
  const navigationClass = isMobile ? styles.mobileNavigation : styles.desktopNavigation;
  const linkClass = isMobile ? styles.mobileNavLink : styles.desktopNavLink;
  const newTripClass = isMobile ? styles.mobileNewTrip : styles.desktopNewTrip;
  const iconSize = isMobile ? 20 : 19;
  const navigationLinks = (
    <>
      <AriaLink
        className={linkClass}
        href="/home"
        {...(activeGlobal === "home" ? { "aria-current": "page" as const } : {})}
      >
        <Home aria-hidden="true" size={iconSize} strokeWidth={1.8} />
        <span>Home</span>
      </AriaLink>
      <AriaLink
        className={linkClass}
        href="/trips"
        {...(activeGlobal === "trips" ? { "aria-current": "page" as const } : {})}
      >
        <Route aria-hidden="true" size={iconSize} strokeWidth={1.8} />
        <span>Trips</span>
      </AriaLink>
    </>
  );

  return (
    <nav className={navigationClass} aria-label="Global navigation">
      {isMobile ? null : (
        <AriaLink className={styles.desktopWordmark} href="/home" aria-label="Ambla home">
          ambla
        </AriaLink>
      )}
      {isMobile ? navigationLinks : <div className={styles.desktopNavList}>{navigationLinks}</div>}
      <AriaLink className={newTripClass} href="/trips/new">
        <Plus aria-hidden="true" size={iconSize} strokeWidth={2} />
        <span>New Trip</span>
      </AriaLink>
      {isMobile ? null : <AccountSession session={session} />}
    </nav>
  );
}

export function GlobalShell({
  activeGlobal,
  children,
  headerActions,
  session,
}: GlobalShellProps) {
  const contextSession = useContext(ShellSessionContext);
  const resolvedSession = session ?? contextSession;
  return (
    <div className={styles.globalShell}>
      <SkipLink targetId="main-content" />
      <GlobalNavigation activeGlobal={activeGlobal} mode="desktop" session={resolvedSession} />
      <div>
        <header className={styles.mobileHeader}>
          <a className={styles.wordmark} href="/home">
            ambla
          </a>
          {headerActions}
          <AccountSession session={resolvedSession} />
        </header>
        <main className={styles.globalMain} id="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
      <GlobalNavigation activeGlobal={activeGlobal} mode="mobile" />
    </div>
  );
}

export type TripDestination = "overview" | "itinerary" | "ideas" | "inbox" | "bookings";

export interface TripShellProps {
  activeGlobal?: GlobalDestination;
  activeTrip: TripDestination;
  children?: ReactNode;
  headerActions?: ReactNode;
  itineraryHref?: string;
  tripContext?: ReactNode;
  tripId: string;
  tripName: ReactNode;
}

export function TripShell({
  activeGlobal = "trips",
  activeTrip,
  children,
  headerActions,
  itineraryHref,
  tripContext,
  tripId,
  tripName,
}: TripShellProps) {
  const destinations: ReadonlyArray<{ href: string; id: TripDestination; label: string }> = [
    { href: `/trips/${tripId}`, id: "overview", label: "Overview" },
    { href: itineraryHref ?? `/trips/${tripId}/itinerary`, id: "itinerary", label: "Itinerary" },
    { href: `/trips/${tripId}/ideas`, id: "ideas", label: "Ideas" },
    { href: `/trips/${tripId}/inbox`, id: "inbox", label: "Inbox" },
    { href: `/trips/${tripId}/bookings`, id: "bookings", label: "Bookings" },
  ];
  return (
    <GlobalShell activeGlobal={activeGlobal}>
      <div className={styles.tripShell}>
        <header className={styles.tripHeader}>
          <div className={styles.tripIdentity}>
            <p className={styles.tripName}>{tripName}</p>
            {tripContext ? <p className={styles.tripContext}>{tripContext}</p> : null}
          </div>
          {headerActions ? <div className={styles.tripActions}>{headerActions}</div> : null}
        </header>
        <nav className={styles.tripNavigation} aria-label="Trip navigation">
          <div className={styles.tripNavigationInner}>
            {destinations.map((destination) => (
              <AriaLink
                className={styles.tripNavLink}
                href={destination.href}
                key={destination.id}
                {...(activeTrip === destination.id ? { "aria-current": "page" as const } : {})}
              >
                {destination.label}
              </AriaLink>
            ))}
          </div>
        </nav>
        <div className={styles.tripContent}>{children}</div>
      </div>
    </GlobalShell>
  );
}

export interface TodayShellProps {
  children?: ReactNode;
  headerActions?: ReactNode;
  tripHref?: string;
  tripName: ReactNode;
}

export function TodayShell({ children, headerActions, tripHref, tripName }: TodayShellProps) {
  return (
    <GlobalShell activeGlobal="home">
      <div className={styles.todayShell}>
        <header className={styles.todayHeader}>
          <div className={styles.tripIdentity}>
            <p className={styles.todayKicker}>Today</p>
            <p className={styles.tripName}>{tripName}</p>
          </div>
          <div className={styles.tripActions}>
            {tripHref ? (
              <AriaLink className={styles.todayPlanLink} href={tripHref}>
                Plan
              </AriaLink>
            ) : null}
            {headerActions}
          </div>
        </header>
        <div className={styles.todayContent}>{children}</div>
      </div>
    </GlobalShell>
  );
}

export interface JourneyShellProps {
  children?: ReactNode;
  headerActions?: ReactNode;
  tripHref?: string;
  tripName: ReactNode;
}

export function JourneyShell({ children, headerActions, tripHref, tripName }: JourneyShellProps) {
  return (
    <GlobalShell activeGlobal="home">
      <div className={styles.todayShell}>
        <header className={styles.todayHeader}>
          <div className={styles.tripIdentity}>
            <p className={styles.todayKicker}>Journey</p>
            <p className={styles.tripName}>{tripName}</p>
          </div>
          <div className={styles.tripActions}>
            {tripHref ? (
              <AriaLink className={styles.todayPlanLink} href={tripHref}>
                Plan
              </AriaLink>
            ) : null}
            {headerActions}
          </div>
        </header>
        <div className={styles.todayContent}>{children}</div>
      </div>
    </GlobalShell>
  );
}

export interface FocusShellProps {
  children?: ReactNode;
  title: ReactNode;
}

export function FocusShell({ children, title }: FocusShellProps) {
  return (
    <div className={styles.focusShell}>
      <SkipLink targetId="focus-content" />
      <header className={styles.focusHeader}>
        <a className={styles.wordmark} href="/">
          ambla
        </a>
      </header>
      <main
        aria-labelledby="focus-title"
        className={styles.focusMain}
        id="focus-content"
        tabIndex={-1}
      >
        <h1 className={styles.focusTitle} id="focus-title">
          {title}
        </h1>
        {children}
      </main>
    </div>
  );
}
