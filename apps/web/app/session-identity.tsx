"use client";

import { Button, Link } from "@ambla/ui";

import { useIdentity } from "./identity-context";

export function SessionIdentity() {
  const identity = useIdentity();

  if (identity.registration === "REGISTERED") {
    const name = identity.displayName?.trim() || "Account";
    return (
      <>
        <p>{name}</p>
        <Link href="/settings">Settings</Link>
        <Button
          aria-label="Sign out"
          isDisabled={identity.signingOut}
          onPress={() => void identity.signOutUser()}
          variant="tertiary"
        >
          {identity.signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </>
    );
  }

  if (
    identity.registration === "GUEST" &&
    process.env.NEXT_PUBLIC_PROGRESSIVE_IDENTITY === "true"
  ) {
    return (
      <>
        <p>Guest in this browser</p>
        <Button
          aria-label="Sign out of this device"
          isDisabled={identity.signingOut}
          onPress={() => void identity.signOutGuest()}
          variant="tertiary"
        >
          {identity.signingOut ? "Signing out this device…" : "Sign out of this device"}
        </Button>
      </>
    );
  }

  return null;
}

export function VisitorProductContinuation() {
  return (
    <>
      <p>
        Home, Trips, and New Trip are for travelers who already have a Guest or account in this
        browser.
      </p>
      <p>
        <Link href="/trips/new" variant="button">
          Plan a trip
        </Link>
      </p>
      <p>
        <Link href="/login">Log in</Link>
        {" · "}
        <Link href="/">Back to ambla</Link>
      </p>
    </>
  );
}
