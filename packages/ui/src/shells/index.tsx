"use client";

import { Home, Plus, Route } from "lucide-react";
import type { ReactNode } from "react";
import { Link as AriaLink } from "react-aria-components";

import importedStyles from "./shells.module.css";

const styles = importedStyles as unknown as Record<
  | "desktopNavLink"
  | "desktopNavList"
  | "desktopNavigation"
  | "desktopNewTrip"
  | "desktopWordmark"
  | "focusHeader"
  | "focusMain"
  | "focusShell"
  | "focusTitle"
  | "globalMain"
  | "globalShell"
  | "mobileHeader"
  | "mobileNavLink"
  | "mobileNavigation"
  | "mobileNewTrip"
  | "skipLink"
  | "tripActions"
  | "tripContent"
  | "tripContext"
  | "tripHeader"
  | "tripIdentity"
  | "tripName"
  | "tripNavLink"
  | "tripNavigation"
  | "tripNavigationInner"
  | "tripShell"
  | "wordmark",
  string
>;

export type GlobalDestination = "home" | "trips";

export interface GlobalShellProps {
  activeGlobal?: GlobalDestination;
  children?: ReactNode;
  headerActions?: ReactNode;
}

interface GlobalNavigationProps {
  activeGlobal: GlobalDestination | undefined;
  mode: "desktop" | "mobile";
}

function GlobalNavigation({ activeGlobal, mode }: GlobalNavigationProps) {
  const isMobile = mode === "mobile";
  const navigationClass = isMobile ? styles.mobileNavigation : styles.desktopNavigation;
  const linkClass = isMobile ? styles.mobileNavLink : styles.desktopNavLink;
  const newTripClass = isMobile ? styles.mobileNewTrip : styles.desktopNewTrip;
  const iconSize = isMobile ? 20 : 19;
  const navigationLinks = (
    <>
      <AriaLink
        className={linkClass}
        href="/"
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
        <AriaLink className={styles.desktopWordmark} href="/" aria-label="Ambla home">
          a
        </AriaLink>
      )}
      {isMobile ? navigationLinks : <div className={styles.desktopNavList}>{navigationLinks}</div>}
      <AriaLink className={newTripClass} href="/trips/new">
        <Plus aria-hidden="true" size={iconSize} strokeWidth={2} />
        <span>New Trip</span>
      </AriaLink>
    </nav>
  );
}

export function GlobalShell({ activeGlobal, children, headerActions }: GlobalShellProps) {
  return (
    <div className={styles.globalShell}>
      <a className={styles.skipLink} href="#main-content">
        Skip to main content
      </a>
      <GlobalNavigation activeGlobal={activeGlobal} mode="desktop" />
      <div>
        <header className={styles.mobileHeader}>
          <a className={styles.wordmark} href="/">
            ambla
          </a>
          {headerActions}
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

const tripDestinations: ReadonlyArray<{ href: string; id: TripDestination; label: string }> = [
  { href: "/trips/current", id: "overview", label: "Overview" },
  { href: "/trips/current/itinerary", id: "itinerary", label: "Itinerary" },
  { href: "/trips/current/ideas", id: "ideas", label: "Ideas" },
  { href: "/trips/current/inbox", id: "inbox", label: "Inbox" },
  { href: "/trips/current/bookings", id: "bookings", label: "Bookings" },
];

export interface TripShellProps {
  activeGlobal?: GlobalDestination;
  activeTrip: TripDestination;
  children?: ReactNode;
  headerActions?: ReactNode;
  tripContext?: ReactNode;
  tripName: ReactNode;
}

export function TripShell({
  activeGlobal = "trips",
  activeTrip,
  children,
  headerActions,
  tripContext,
  tripName,
}: TripShellProps) {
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
            {tripDestinations.map((destination) => (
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

export interface FocusShellProps {
  children?: ReactNode;
  title: ReactNode;
}

export function FocusShell({ children, title }: FocusShellProps) {
  return (
    <div className={styles.focusShell}>
      <a className={styles.skipLink} href="#focus-content">
        Skip to main content
      </a>
      <header className={styles.focusHeader}>
        <a className={styles.wordmark} href="/">
          ambla
        </a>
      </header>
      <main className={styles.focusMain} id="focus-content" tabIndex={-1}>
        <h1 className={styles.focusTitle}>{title}</h1>
        {children}
      </main>
    </div>
  );
}
