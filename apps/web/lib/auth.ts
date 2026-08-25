import { apiUrl, readJson, requestJson } from "./api";
import {
  additionalTripIntentSchema,
  type CompleteProgressiveRegistrationContract,
  type AdditionalTripIntentContract,
  type EntryIntentContract,
  type ExperienceContextContract,
  type TripDraftContract,
} from "@ambla/contracts";
import {
  clearPendingGuestClaim,
  readPendingGuestClaim,
  rememberPendingGuestClaim,
} from "./guest-claim";
import { clearTripDraft } from "./trip-draft";

export interface AuthMethods {
  google: boolean;
  magicLink: boolean;
  password: boolean;
}

export interface CurrentUserSummary {
  displayName?: string;
  id?: string;
}

export const DEFAULT_AUTHENTICATED_DESTINATION = "/home";

/**
 * Only same-origin path destinations are honored, so an attacker cannot use
 * ?returnTo= to bounce a fresh session to another site.
 */
export function sanitizeReturnTo(
  raw: string | null | undefined,
  fallback: string = DEFAULT_AUTHENTICATED_DESTINATION,
): string {
  if (!raw) {
    return fallback;
  }
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return fallback;
  }
  try {
    const destination = new URL(raw, "https://ambla.invalid");
    if (
      destination.origin !== "https://ambla.invalid" ||
      destination.pathname === "/login" ||
      destination.pathname.startsWith("/v1/")
    ) {
      return fallback;
    }
    const sensitiveKey = /(?:code|credential|invite|key|magic|secret|token)/i;
    if ([...destination.searchParams.keys()].some((key) => sensitiveKey.test(key))) {
      return fallback;
    }
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return fallback;
  }
}

export async function signOutRegisteredUser(): Promise<boolean> {
  const result = await requestJson("/v1/auth/sign-out", { method: "POST" });
  if (!result.ok) {
    return false;
  }
  window.location.assign("/");
  return true;
}

export async function signOutCurrentGuestDevice(): Promise<boolean> {
  const result = await requestJson("/v1/identity/guest/sign-out", { method: "POST" });
  if (!result.ok) return false;
  clearPendingGuestClaim();
  clearTripDraft();
  try {
    sessionStorage.clear();
  } catch {
    // The server-side session is revoked even when browser privacy mode blocks storage access.
  }
  window.location.assign("/");
  return true;
}

export function navigateToIdentityRecovery(returnTo: string): void {
  const safeDestination = sanitizeReturnTo(returnTo);
  window.location.assign(`/recover?returnTo=${encodeURIComponent(safeDestination)}`);
}

export async function recoverGuestIdentity(): Promise<boolean> {
  const result = await requestJson("/v1/identity/guest/recover", { method: "POST" });
  return result.ok;
}

export function fetchAuthMethods(): Promise<AuthMethods> {
  return readJson<AuthMethods>("/v1/auth/methods");
}

export function fetchCurrentUser(): Promise<CurrentUserSummary | undefined> {
  return requestJson<CurrentUserSummary>("/v1/me").then((result) =>
    result.ok && result.data.id ? result.data : undefined,
  );
}

export function fetchExperienceContext(
  intent: EntryIntentContract = "return-to-product",
): Promise<ExperienceContextContract | undefined> {
  return requestJson<ExperienceContextContract>(
    `/v1/experience?intent=${encodeURIComponent(intent)}`,
  ).then((result) => (result.ok ? result.data : undefined));
}

export async function preserveAdditionalTripIntent(
  draft: TripDraftContract,
): Promise<AdditionalTripIntentContract | undefined> {
  const result = await requestJson<AdditionalTripIntentContract>(
    "/v1/entry-intents/additional-trip",
    {
      body: JSON.stringify({
        action: "CREATE_TRIP",
        destination: "/trips/new",
        draft,
        kind: "plan-trip",
      }),
      method: "PUT",
    },
  );
  const parsed = additionalTripIntentSchema.safeParse(result.data);
  return result.ok && parsed.success ? parsed.data : undefined;
}

export async function restoreAdditionalTripIntent(): Promise<
  AdditionalTripIntentContract | undefined
> {
  const result = await requestJson<AdditionalTripIntentContract>(
    "/v1/entry-intents/additional-trip",
  );
  const parsed = additionalTripIntentSchema.safeParse(result.data);
  return result.ok && parsed.success ? parsed.data : undefined;
}

export async function cancelAdditionalTripIntent(): Promise<boolean> {
  const result = await requestJson("/v1/entry-intents/additional-trip", { method: "DELETE" });
  return result.ok;
}

const ENTRY_INTENT_KEY = "ambla.entry-intent";

export function rememberEntryIntent(intent: EntryIntentContract): void {
  sessionStorage.setItem(ENTRY_INTENT_KEY, intent);
}

export function readEntryIntent(): EntryIntentContract {
  const intent = sessionStorage.getItem(ENTRY_INTENT_KEY);
  return intent === "plan-trip" || intent === "accept-invite" ? intent : "return-to-product";
}

export async function completeContextualOnboarding(
  intent: EntryIntentContract,
  version: number,
): Promise<boolean> {
  const result = await requestJson("/v1/onboarding/complete", {
    body: JSON.stringify({ intent, version }),
    method: "POST",
  });
  if (result.ok) sessionStorage.removeItem(ENTRY_INTENT_KEY);
  return result.ok;
}

/** Builds the absolute URL auth providers should return the traveler to. */
export function authCallbackUrl(returnToPath: string): string {
  return `${window.location.origin}/login?returnTo=${encodeURIComponent(returnToPath)}`;
}

export interface MagicLinkRequestResult {
  detail: string;
  ok: boolean;
}

export async function requestMagicLink(
  email: string,
  returnToPath: string,
): Promise<MagicLinkRequestResult> {
  const result = await requestJson<{ detail?: string }>("/v1/auth/magic-link", {
    body: JSON.stringify({
      callbackURL: authCallbackUrl(returnToPath),
      email,
    }),
    method: "POST",
  });
  if (!result.ok && result.offline) {
    return {
      detail: "You appear to be offline. Try again when you have a connection.",
      ok: false,
    };
  }
  if (!result.ok) {
    return {
      detail:
        typeof result.data.detail === "string"
          ? result.data.detail
          : "We couldn't send a sign-in link right now. Please try again shortly.",
      ok: false,
    };
  }
  return {
    detail:
      typeof result.data.detail === "string"
        ? result.data.detail
        : "If that email can receive mail, we sent a sign-in link.",
    ok: true,
  };
}

/** Starts Google OAuth; resolves false when no redirect URL was provided. */
export async function beginGoogleSignIn(returnToPath: string): Promise<boolean> {
  try {
    const response = await fetch(apiUrl("/v1/auth/sign-in/social"), {
      body: JSON.stringify({
        callbackURL: authCallbackUrl(returnToPath),
        provider: "google",
      }),
      credentials: "include",
      headers: { "content-type": "application/json" },
      method: "POST",
    });
    const payload = (await response.json().catch(() => ({}))) as { url?: string };
    if (payload.url) {
      window.location.assign(payload.url);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Completes a pending guest → account claim after authentication.
 * Returns the trip id when contributions were claimed (or no guest session
 * remained), so callers can send the traveler back to that trip.
 */
export async function completePendingGuestClaim(): Promise<string | undefined> {
  const progressive = await requestJson("/v1/identity/upgrade", { method: "POST" });
  const registration = progressive.data as Partial<CompleteProgressiveRegistrationContract>;
  if (progressive.ok && registration.status === "registered") {
    clearPendingGuestClaim();
    clearTripDraft();
    window.dispatchEvent(
      new CustomEvent("ambla:identity-established", { detail: { intent: "plan-trip" } }),
    );
    return registration.continuation?.destination;
  }
  // A disabled route or an account without a Guest proof stays on the compatibility path.
  if (progressive.status !== 404 && progressive.status !== 401) {
    throw new Error("We couldn't finish upgrading this trip. Your Guest experience is unchanged.");
  }
  const pendingTripId = readPendingGuestClaim();
  if (!pendingTripId) {
    return undefined;
  }
  clearPendingGuestClaim();
  const claim = await requestJson<{ status?: string }>(`/v1/trips/${pendingTripId}/claim`, {
    method: "POST",
  });
  if (claim.ok && (claim.data.status === "claimed" || claim.data.status === "no-guest-session")) {
    return pendingTripId;
  }
  rememberPendingGuestClaim(pendingTripId);
  return undefined;
}
