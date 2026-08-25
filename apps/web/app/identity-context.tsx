"use client";

import type { ExperienceContextContract } from "@ambla/contracts";
import { createContext, useContext, type ReactNode } from "react";

export interface ProductIdentity {
  displayName?: string | undefined;
  registration: ExperienceContextContract["registration"] | "unknown";
  signOutGuest: () => Promise<void>;
  signOutUser: () => Promise<void>;
  signingOut: boolean;
}

const IdentityContext = createContext<ProductIdentity>({
  registration: "unknown",
  signOutGuest: async () => undefined,
  signOutUser: async () => undefined,
  signingOut: false,
});

export function IdentityProvider({
  children,
  value,
}: {
  children: ReactNode;
  value: ProductIdentity;
}) {
  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>;
}

export function useIdentity(): ProductIdentity {
  return useContext(IdentityContext);
}
