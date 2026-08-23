"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import styles from "./public-shell.module.css";

function classes(...values: Array<string | undefined | false>): string {
  return values.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ */
/* Containers                                                          */
/* ------------------------------------------------------------------ */

export interface PublicContainerProps {
  children: ReactNode;
  className?: string | undefined;
  size?: "standard" | "readable" | undefined;
}

export function PublicContainer({ children, className, size = "standard" }: PublicContainerProps) {
  return (
    <div
      className={classes(styles.container, size === "readable" && styles.readable, className)}
    >
      {children}
    </div>
  );
}

export interface PublicSectionProps {
  "aria-labelledby"?: string | undefined;
  children: ReactNode;
  className?: string | undefined;
  id?: string | undefined;
  /** muted = quiet alternating band; accent = warm editorial surface. */
  surface?: "canvas" | "muted" | "warm" | "sage" | undefined;
}

const surfaceClass: Record<NonNullable<PublicSectionProps["surface"]>, string | undefined> = {
  canvas: undefined,
  muted: styles.surfaceMuted,
  sage: styles.surfaceSage,
  warm: styles.surfaceWarm,
};

export function PublicSection({
  "aria-labelledby": ariaLabelledBy,
  children,
  className,
  id,
  surface = "canvas",
}: PublicSectionProps) {
  return (
    <section
      className={classes(styles.section, surfaceClass[surface], className)}
      {...(ariaLabelledBy === undefined ? {} : { "aria-labelledby": ariaLabelledBy })}
      {...(id === undefined ? {} : { id })}
    >
      {children}
    </section>
  );
}

export interface PublicCTAGroupProps {
  align?: "start" | "center" | undefined;
  children: ReactNode;
  className?: string | undefined;
}

export function PublicCTAGroup({ align = "start", children, className }: PublicCTAGroupProps) {
  return (
    <div
      className={classes(styles.ctaGroup, align === "center" && styles.ctaGroupCenter, className)}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export interface PublicActionProps {
  children: ReactNode;
  className?: string | undefined;
  href: string;
  size?: "default" | "large" | undefined;
  variant?: "primary" | "secondary" | "quiet" | undefined;
}

/** Link styled as an Ambla action; geometry matches product controls. */
export function PublicAction({
  children,
  className,
  href,
  size = "default",
  variant = "primary",
}: PublicActionProps) {
  return (
    <Link
      className={classes(
        variant === "quiet" ? styles.quietAction : styles.action,
        variant === "primary" && styles.actionPrimary,
        variant === "secondary" && styles.actionSecondary,
        size === "large" && styles.actionLarge,
        className,
      )}
      href={href}
    >
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

function PublicNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={classes(styles.nav, scrolled && styles.navScrolled)}>
      <div className={styles.navInner}>
        <Link className={styles.wordmark} href="/">
          ambla
        </Link>
        <nav aria-label="Public navigation" className={styles.navActions}>
          <Link className={styles.navHow} href="/#how-it-works">
            How it works
          </Link>
          <Link className={styles.navLogin} href="/login">
            Log in
          </Link>
          <PublicAction href="/trips/new" variant="primary">
            Plan a trip
          </PublicAction>
        </nav>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */

function PublicFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerBrand}>
          <p className={styles.footerWordmark}>ambla</p>
          <p className={styles.footerTagline}>Travel better, not faster.</p>
        </div>
        <nav aria-label="Footer" className={styles.footerLinks}>
          <Link className={styles.footerLink} href="/#how-it-works">
            How it works
          </Link>
          <Link className={styles.footerLink} href="/login">
            Log in
          </Link>
          <Link className={styles.footerLink} href="/join">
            Join a trip
          </Link>
          <Link className={styles.footerLink} href="/privacy">
            Privacy
          </Link>
        </nav>
      </div>
    </footer>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

export interface PublicShellProps {
  children: ReactNode;
}

export function PublicShell({ children }: PublicShellProps) {
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#public-content">
        Skip to main content
      </a>
      <PublicNav />
      <main className={styles.main} id="public-content" tabIndex={-1}>
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
