"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { completePendingGuestClaim, fetchCurrentUser, sanitizeReturnTo } from "../../../lib/auth";
import { AuthPanel } from "../components/auth-panel";
import { PublicContainer } from "../components/public-shell";
import { Reveal } from "../components/reveal";
import styles from "./page.module.css";

export default function LoginRoute() {
  return (
    <Suspense fallback={null}>
      <LoginPage />
    </Suspense>
  );
}

type SessionState = "checking" | "anonymous" | "restoring";

/**
 * Public authentication entry, also the single return point for Magic Link
 * and OAuth callbacks (?returnTo= carries the original intent). When a
 * session already exists it restores intent: completes any pending guest
 * claim, then continues to the original destination.
 */
function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"));
  const linkError = searchParams.get("error");
  const [session, setSession] = useState<SessionState>("checking");
  const [restoreError, setRestoreError] = useState<string>();
  const restoringRef = useRef(false);

  useEffect(() => {
    void fetchCurrentUser().then(async (user) => {
      if (!user) {
        setSession("anonymous");
        return;
      }
      if (restoringRef.current) {
        return;
      }
      restoringRef.current = true;
      setSession("restoring");
      try {
        const restored = await completePendingGuestClaim();
        router.replace(
          restored?.startsWith("/") ? restored : restored ? `/trips/${restored}` : returnTo,
        );
      } catch (error) {
        restoringRef.current = false;
        setSession("anonymous");
        setRestoreError(error instanceof Error ? error.message : "We couldn't restore your trip.");
      }
    });
  }, [returnTo, router]);

  return (
    <div className={styles.page}>
      <PublicContainer className={styles.layout}>
        <div className={styles.card}>
          <Reveal
            as="h1"
            className={styles.title}
            distance="var(--motion-distance-sm)"
            mode="mount"
          >
            Continue to your trips
          </Reveal>
          <Reveal as="p" className={styles.lede} delay={1} mode="mount">
            One account for planning and traveling. New here? The same steps create your account.
          </Reveal>

          {linkError ? (
            <p className={styles.linkError} role="alert">
              That sign-in link is no longer valid — it may have expired or already been used.
              Request a fresh one below.
            </p>
          ) : null}
          {restoreError ? (
            <p className={styles.linkError} role="alert">
              {restoreError} Try again to continue.
            </p>
          ) : null}

          <div aria-live="polite" className={styles.panelSlot}>
            {session === "checking" ? (
              <p className={styles.quietStatus}>Checking your session…</p>
            ) : session === "restoring" ? (
              <p className={styles.quietStatus} role="status">
                You&apos;re signed in — taking you back to where you left off.
              </p>
            ) : (
              <Reveal delay={3} mode="mount">
                <AuthPanel returnTo={returnTo} />
              </Reveal>
            )}
          </div>

          <p className={styles.altPath}>
            Joining someone&apos;s trip with an invite? <Link href="/join">Enter it here</Link> — no
            account needed.
          </p>
        </div>
      </PublicContainer>
    </div>
  );
}
