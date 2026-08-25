"use client";

import { FocusShell, GlobalShell, type GlobalDestination } from "@ambla/ui";
import type { ReactNode } from "react";

import { useIdentity } from "./identity-context";
import { VisitorProductContinuation } from "./session-identity";

export function ActorProductShell({
  activeGlobal,
  children,
  visitorTitle,
}: {
  activeGlobal: GlobalDestination;
  children: ReactNode;
  visitorTitle: string;
}) {
  const identity = useIdentity();
  if (identity.registration === "unknown") {
    return (
      <FocusShell title={visitorTitle}>
        <p role="status">Checking this browser’s session.</p>
      </FocusShell>
    );
  }
  if (identity.registration === "GUEST" || identity.registration === "REGISTERED") {
    return <GlobalShell activeGlobal={activeGlobal}>{children}</GlobalShell>;
  }

  return (
    <FocusShell title={visitorTitle}>
      <VisitorProductContinuation />
    </FocusShell>
  );
}
